import { equal, ok } from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { hash } from "node:crypto";
import { test } from "node:test";
import { chromium, expect, request } from "@playwright/test";
import { connect } from "drizzle-orm/postgres";
import messages from "../messages/en.json" with { type: "json" };
import { buildApplication } from "./browser-setup.ts";
import { browserURL, projectRoot, testEnvironment } from "./env.ts";
import { startPostgres } from "./postgres.ts";

const origin = browserURL(false);
const signIn = "/api/auth/sign-in/social";
const data = { callbackURL: "/account", provider: "github", requestSignUp: true };
type Finish = (identity: "alex" | "sam") => Promise<string>;

test("GitHub registration with single-use invitations", async (t) => {
  await using resources = new AsyncDisposableStack();
  const { issuer, migration, runtime, sql } = await startPostgres(resources);
  const query = (statement: string): string => sql("starter", statement);
  const invite = (...args: string[]): string =>
    execFileSync(process.execPath, ["--run", "invite", "--", ...args], {
      cwd: projectRoot,
      encoding: "utf8",
      env: { ...testEnvironment(process.env), DATABASE_URL: issuer },
      timeout: 15_000,
    });
  const issue = (): { id: string; code: string } => {
    const output = invite();
    const id = /^ID ([\da-f-]{36})$/m.exec(output)?.[1];
    const code = /^Code ([\w-]{43})$/m.exec(output)?.[1];
    ok(id && code, "The operator must receive a revocation ID and a code");

    return { code, id };
  };
  const first = issue();
  equal(
    query(`SELECT code_hash FROM invitation WHERE id = '${first.id}'`),
    hash("sha256", first.code),
  );
  equal(
    query(
      "SELECT expires_at BETWEEN now() + interval '167 hours 59 minutes' AND now() + interval '168 hours' FROM invitation",
    ),
    "t",
  );
  equal(
    query("SELECT has_any_column_privilege('starter_app', 'invitation', 'INSERT, UPDATE')"),
    "f",
  );
  equal(query(`SELECT has_table_privilege('starter_issuer', '"user"', 'SELECT')`), "f");

  const start = await buildApplication(false, resources, runtime);
  // Each OAuth flow has its own state cookie, even when the code is shared.
  let nextIP = 10;
  const begin = async (code?: string): Promise<Finish> => {
    const client = resources.use(
      await request.newContext({
        baseURL: origin,
        extraHTTPHeaders: { "x-forwarded-for": `192.0.2.${nextIP++}` },
      }),
    );
    const response = await client.post(signIn, {
      data,
      headers: { origin, ...(code && { "invitation-code": code }) },
    });
    equal(response.status(), 200);
    const url = new URL((await response.json()).url);
    const state = url.searchParams.get("state");
    ok(state);
    if (code) {
      ok(!url.href.includes(code));
      ok(!query("SELECT value FROM verification").includes(code));
    }

    return async (identity): Promise<string> => {
      const callback = await client.get("/api/auth/callback/github", {
        maxRedirects: 0,
        params: { code: identity, state },
      });
      equal(callback.status(), 302);
      const location = callback.headers().location;
      ok(location);
      const redirect = new URL(location, origin);

      return redirect.searchParams.get("error") ?? redirect.pathname;
    };
  };

  await t.test(
    "closing registration during GitHub authorization preserves the invitation",
    async () => {
      let finish: Finish;
      {
        await using server = new AsyncDisposableStack();
        await start(server, "invitation");
        finish = await begin(first.code);
      }
      await using server = new AsyncDisposableStack();
      await start(server, "closed");
      equal(await finish("alex"), "signup_disabled");
      const closed = await begin(first.code);
      equal(await closed("alex"), "signup_disabled");
      equal(query("SELECT count(*) FROM invitation"), "1");
    },
  );

  await t.test(
    "an invitation expiring during a row lock fails even with a slow app clock",
    async () => {
      await using server = new AsyncDisposableStack();
      await start(server, "invitation", { clockLagMs: 10_000 });
      const locked = issue();
      const finish = await begin(locked.code);
      const owner = await connect({ ssl: false, url: migration });
      server.defer(() => owner.end());
      const row = `FROM invitation WHERE id = '${locked.id}'`;
      await owner.query(
        "UPDATE invitation SET expires_at = clock_timestamp() + interval '3 seconds' WHERE id = $1",
        [locked.id],
      );
      const { pending } = await owner.transaction(async (tx) => {
        const lock = await tx.query(`SELECT pg_backend_pid() ${row} FOR UPDATE`);
        const holder = lock.rows[0]?.[0];
        ok(typeof holder === "number");
        const blocked = `SELECT EXISTS (
          SELECT FROM pg_stat_activity WHERE usename = 'starter_app'
            AND query ILIKE '%delete%invitation%' AND ${holder} = ANY(pg_blocking_pids(pid))
        )`;
        const pending = finish("alex");
        await expect.poll(() => query(blocked)).toBe("t");
        equal(query(`SELECT expires_at > clock_timestamp() ${row}`), "t");
        await expect.poll(() => query(`SELECT expires_at <= clock_timestamp() ${row}`)).toBe("t");

        // Release the lock before waiting for the callback to finish.
        return { pending };
      });
      equal(await pending, "INVITATION_REQUIRED");
      equal(query('SELECT count(*) FROM "user"'), "0");
      equal(query("SELECT count(*) FROM account"), "0");
      equal(query(`SELECT count(*) ${row}`), "1");
    },
  );

  await using server = new AsyncDisposableStack();
  await start(server, "invitation");
  await t.test("direct sign-in accepts only a server-validated invitation", async () => {
    await using client = await request.newContext({ baseURL: origin });
    const spoofed = await client.post(signIn, {
      data: { ...data, additionalData: { serverContext: { invitationId: first.id } } },
      headers: { origin },
    });
    equal(spoofed.status(), 400);
    const invalid = await begin("x".repeat(43));
    equal(await invalid("alex"), "INVITATION_REQUIRED");
    const other = issue();
    const expired = await begin(other.code);
    query(
      `UPDATE invitation SET expires_at = now() - interval '1 second' WHERE id = '${other.id}'`,
    );
    equal(await expired("alex"), "INVITATION_REQUIRED");
    const revoked = await begin(first.code);
    equal(invite("revoke", first.id).trim(), "Invitation revoked.");
    equal(await revoked("alex"), "INVITATION_REQUIRED");
    equal(query('SELECT count(*) FROM "user"'), "0");
    equal(query("SELECT count(*) FROM account"), "0");
  });

  const shared = issue();
  const available = (): string => query("SELECT count(*) FROM invitation WHERE expires_at > now()");
  await t.test(
    "a failed GitHub account insert restores the invitation and rolls back the user",
    async () => {
      const finish = await begin(shared.code);
      query("REVOKE INSERT ON account FROM starter_app");
      try {
        equal(await finish("alex"), "unable_to_create_user");
      } finally {
        query("GRANT INSERT ON account TO starter_app");
      }
      equal(query('SELECT count(*) FROM "user"'), "0");
      equal(available(), "1");
    },
  );

  await t.test(
    "two new identities racing for the same invitation register exactly one account",
    async () => {
      const [alex, sam] = await Promise.all([begin(shared.code), begin(shared.code)]);
      const results = await Promise.all([alex("alex"), sam("sam")]);
      equal(results.filter((result) => result === "/account").length, 1, results.join(", "));
      ok(results.includes("INVITATION_REQUIRED"));
      equal(query('SELECT count(*) FROM "user"'), "1");
      equal(query("SELECT count(*) FROM account"), "1");
      equal(query("SELECT count(*) FROM session"), "1");
      equal(available(), "0");
    },
  );

  const existing = query('SELECT name FROM "user"') === "Alex" ? "alex" : "sam";
  const newcomer = existing === "alex" ? "sam" : "alex";
  const next = issue();
  await t.test("a used code fails and a returning user leaves a fresh code unused", async () => {
    const replay = await begin(shared.code);
    equal(await replay(newcomer), "INVITATION_REQUIRED");
    const returning = await begin(next.code);
    equal(await returning(existing), "/account");
    equal(available(), "1");
  });

  await t.test(
    "the form preserves retries and consumes the code when registration commits",
    async () => {
      await using browser = await chromium.launch();
      await using context = await browser.newContext({
        baseURL: origin,
        extraHTTPHeaders: { "x-forwarded-for": "192.0.2.90" },
      });
      const page = await context.newPage();
      let cancel = true;
      await page.route("https://github.com/login/oauth/authorize**", async (route) => {
        const url = new URL(route.request().url());
        ok(!url.href.includes(next.code) && !route.request().headers()["invitation-code"]);
        const state = url.searchParams.get("state");
        ok(state);
        const location = new URL("/api/auth/callback/github", origin);
        location.searchParams.set("state", state);
        if (cancel) location.searchParams.set("error", "access_denied");
        else location.searchParams.set("code", newcomer);
        await route.fulfill({ headers: { location: location.href }, status: 302 });
      });
      await page.goto("/");
      const field = page.getByLabel(messages.Home.invitationCode);
      await expect(field).toHaveAccessibleDescription(messages.Home.invitationHint);
      await field.fill(next.code);
      await page.route(signIn, (route) => route.abort(), { times: 1 });
      await field.press("Enter");
      await expect(page.getByRole("status")).toHaveText(messages.Home.failed);
      ok((await field.inputValue()) === next.code);
      await field.press("Enter");
      await expect(page.getByRole("status")).toHaveText(messages.Home.cancelled);
      equal(available(), "1");

      cancel = false;
      query("REVOKE INSERT ON session FROM starter_app");
      try {
        await field.fill(next.code);
        await field.press("Enter");
        await expect(page).toHaveURL("/?error=SESSION_CREATION_FAILED");
      } finally {
        query("GRANT INSERT ON session TO starter_app");
      }
      equal(available(), "0");
      equal(query('SELECT count(*) FROM "user"'), "2");
      equal(query("SELECT count(*) FROM account"), "2");
      await expect(field).toHaveValue("");
      await page.getByRole("button", { name: messages.Home.signIn }).click();
      await expect(page).toHaveURL("/account");
    },
  );
});
