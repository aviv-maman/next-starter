import { equal, ok } from "node:assert/strict";
import { hash, randomBytes } from "node:crypto";
import { test } from "node:test";
import { chromium, expect, type Locator, type Page } from "@playwright/test";
import messages from "../../messages/en.json" with { type: "json" };
import hebrew from "../../messages/he.json" with { type: "json" };
import { browserURL } from "../env.ts";
import { startPostgres } from "../postgres.ts";
import { application, signInDirectly } from "./setup.ts";

const origin = browserURL(false);
const { Account, Home } = messages;
const githubSignIn = Home.signIn.replace("{provider}", "GitHub");
const googleSignIn = Home.signIn.replace("{provider}", "Google");
const connectGitHub = Account.connect.replace("{provider}", "GitHub");
const connectGoogle = Account.connect.replace("{provider}", "Google");

const button = (page: Page, name: string): Locator =>
  page.getByRole("button", { exact: true, name });
const methods = (page: Page): Locator => page.getByRole("region", { name: Account.methods });

async function mockProviders(page: Page, getIdentity: () => string): Promise<void> {
  let ip = 10;
  // Each sign-in gets an independent rate limit. OAuth never leaves the test browser.
  await page.route("/api/auth/sign-in/social", (route) =>
    route.continue({
      headers: { ...route.request().headers(), "x-forwarded-for": `192.0.2.${ip++}` },
    }),
  );
  await page.route(
    (url) => url.origin !== origin,
    async (route) => {
      const url = new URL(route.request().url());
      const google = url.origin === "https://accounts.google.com";
      equal(
        url.origin + url.pathname,
        google
          ? "https://accounts.google.com/o/oauth2/v2/auth"
          : "https://github.com/login/oauth/authorize",
      );
      const params = url.searchParams;
      const callback = new URL(`/api/auth/callback/${google ? "google" : "github"}`, origin);
      equal(params.get("redirect_uri"), callback.href);
      if (google) {
        equal(params.get("scope")?.split(" ").sort().join(" "), "email openid profile");
        equal(params.get("code_challenge_method"), "S256");
        ok(!params.has("include_granted_scopes"));
      }
      const state = params.get("state");
      ok(state);
      callback.searchParams.set("state", state);
      callback.searchParams.set("code", getIdentity());
      await route.fulfill({ headers: { location: callback.href }, status: 302 });
    },
  );
}

test("Google and GitHub share an account only after an explicit connection", async (t) => {
  await using resources = new AsyncDisposableStack();
  const { query, runtime } = await startPostgres(resources);
  const start = application().createServer(runtime, ["github", "google"]);
  await using browser = await chromium.launch();

  t.beforeEach(() => {
    // Deleting users also clears their linked accounts, sessions and security events.
    query('DELETE FROM "user"; DELETE FROM invitation; DELETE FROM verification');
  });

  const seedLinkedUsers = (): void => {
    query(`INSERT INTO "user" (id, name, email, email_verified) VALUES
      ('user-sam', 'Sam', 'sam@example.com', true),
      ('user-alex', 'Google Alex', 'alexander.reallylongaddress.for.testing.reflow@example.com', true);
      INSERT INTO account (id, provider_id, account_id, user_id, updated_at) VALUES
      ('google-sam', 'google', 'sam', 'user-sam', now()),
      ('github-sam', 'github', '456', 'user-sam', now()),
      ('google-alex', 'google', 'alex', 'user-alex', now()),
      ('github-alex', 'github', '123', 'user-alex', now())`);
  };

  const checkLinkedAccounts = (): void => {
    equal(query('SELECT count(*) FROM "user"'), "1");
    equal(query("SELECT count(*) FROM account"), "2");
    equal(query("SELECT count(*) FROM account WHERE id_token IS NOT NULL"), "0");
    equal(query("SELECT count(*) FROM account WHERE access_token = 'synthetic-google-token'"), "0");
  };

  const rejectImplicitLink = async (page: Page, label: string): Promise<void> => {
    const status = page.getByRole("status");
    const count = query("SELECT count(*) FROM account");
    await button(page, label).click();
    await expect(status).toHaveText(Home.notLinked);
    await expect(button(page, githubSignIn)).toBeVisible();
    await expect(button(page, googleSignIn)).toBeVisible();
    await page.reload();
    await expect(status).toHaveText(Home.notLinked);
    equal(query("SELECT count(*) FROM account"), count);
    equal(query("SELECT count(*) FROM session"), "0");
  };

  await t.test(
    "OAuth returns to the initiating Hebrew page even with an English cookie",
    async () => {
      await using server = new AsyncDisposableStack();
      await start(server, "open");
      await using page = await browser.newPage({ baseURL: origin, locale: "en-US" });
      let identity = "sam-unverified";
      await mockProviders(page, () => identity);
      const { Account, Home } = hebrew;
      const signIn = button(page, Home.signIn.replace("{provider}", "Google"));
      const connect = button(page, Account.connect.replace("{provider}", "GitHub"));
      const reauthenticate = button(page, Account.reauthenticate.replace("{provider}", "Google"));
      const section = page.getByRole("region", { name: Account.methods });
      const preferEnglish = (): Promise<void> =>
        page.context().addCookies([{ name: "NEXT_LOCALE", url: origin, value: "en" }]);

      await page.goto("/he");
      await preferEnglish();
      await signIn.click();
      await expect(page).toHaveURL(
        (url) => url.pathname === "/he" && url.searchParams.get("error") === "email_not_verified",
      );
      await expect(page.getByRole("status")).toHaveText(Home.unverified);
      identity = "sam";
      await preferEnglish();
      await signIn.click();
      await expect(page).toHaveURL("/he/account");

      identity = "alex";
      await preferEnglish();
      await connect.click();
      await expect(section.getByRole("status")).toHaveText(Account.emailMismatch);
      identity = "sam";
      await preferEnglish();
      await connect.click();
      await expect(section.getByRole("listitem")).toHaveCount(2);
      await expect(page).toHaveURL("/he/account");

      query("UPDATE session SET created_at = created_at - interval '15 minutes'");
      await page.reload();
      await expect(reauthenticate).toBeVisible();
      identity = "alex";
      await preferEnglish();
      await reauthenticate.click();
      await expect(section.getByRole("status")).toHaveText(Account.reauthFailed);
      identity = "sam";
      await preferEnglish();
      await reauthenticate.click();
      await expect(page.getByText(Account.noOtherSessions)).toBeVisible();
      await expect(page).toHaveURL("/he/account");
    },
  );

  await t.test("a callback without state falls back to normal language negotiation", async () => {
    await using server = new AsyncDisposableStack();
    await start(server, "open");
    await using page = await browser.newPage({ baseURL: origin, locale: "en-US" });
    await page.context().addCookies([{ name: "NEXT_LOCALE", url: origin, value: "he" }]);
    await page.goto("/api/auth/callback/github?error=access_denied");
    await expect(page).toHaveURL("/he?error=state_not_found");
    await expect(page.getByRole("status")).toHaveText(hebrew.Home.failed);
    equal(query("SELECT count(*) FROM session"), "0");
  });

  await t.test("Google first, verified invitation and explicit GitHub connection", async () => {
    await using server = new AsyncDisposableStack();
    await start(server, "invitation");
    await using page = await browser.newPage({ baseURL: origin });
    let identity = "sam-unverified";
    await mockProviders(page, () => identity);
    const invitation = page.getByLabel(Home.invitationCode);
    const account = page.locator("dd code");
    const status = page.getByRole("status");
    const code = randomBytes(32).toString("base64url");
    const issue = `INSERT INTO invitation (code_hash) VALUES ('${hash("sha256", code)}')`;
    query(issue);
    await page.goto("/en");
    await invitation.fill(code);
    await button(page, googleSignIn).click();
    await expect(status).toHaveText(Home.unverified);
    equal(query('SELECT count(*) FROM "user"'), "0");
    equal(query("SELECT count(*) FROM invitation"), "1");

    identity = "alex";
    await invitation.fill(code);
    await button(page, googleSignIn).click();
    await expect(button(page, connectGitHub)).toBeVisible();
    const user = query('SELECT id FROM "user"');
    await expect(account).toHaveText(user);
    const email = query('SELECT email FROM "user"');
    equal(query("SELECT count(*) FROM invitation"), "0");
    query(issue);
    await button(page, Account.signOut).click();
    await invitation.fill(code);
    await rejectImplicitLink(page, githubSignIn);
    equal(query("SELECT count(*) FROM invitation"), "1");
    await button(page, googleSignIn).click();
    await expect(account).toHaveText(user);

    const link = await page.request.post("/api/auth/link-social", {
      data: { callbackURL: "/en/account", provider: "github" },
      headers: { "expected-session-id": query("SELECT id FROM session"), origin },
    });
    equal(link.status(), 200);
    const state = new URL((await link.json()).url).searchParams.get("state");
    ok(state);
    query("DELETE FROM session");
    await page.goto(`/api/auth/callback/github?${new URLSearchParams({ code: "alex", state })}`);
    await expect(status).toHaveText(Home.failed);
    equal(query("SELECT count(*) FROM account"), "1");
    await button(page, googleSignIn).click();
    await expect(account).toHaveText(user);

    identity = "sam";
    await button(page, connectGitHub).click();
    await expect(methods(page).getByRole("status")).toHaveText(Account.emailMismatch);
    equal(query("SELECT count(*) FROM account"), "1");
    identity = "alex";
    const session = query("SELECT id FROM session");
    await button(page, connectGitHub).click();
    await expect(methods(page).getByRole("listitem")).toHaveCount(2);
    equal(query("SELECT id FROM session"), session);
    equal(query("SELECT count(*) FROM invitation"), "1");
    // Registration and rejected callbacks must not appear as connections.
    equal(
      query(
        "SELECT string_agg(concat_ws(' ', action, provider), ',' ORDER BY id) FROM security_event",
      ),
      "signIn Google,signOut,signIn Google,signIn Google,link GitHub",
    );
    await button(page, Account.signOut).click();
    await button(page, githubSignIn).click();
    await expect(account).toHaveText(user);
    await expect(page.getByLabel(Account.name)).toHaveValue("Google Alex");

    await button(page, Account.signOut).click();
    identity = "changed";
    await button(page, googleSignIn).click();
    await expect(account).toHaveText(user);
    checkLinkedAccounts();
    equal(query('SELECT email FROM "user"'), email);
    await button(page, Account.signOut).click();
    await expect(invitation).toBeVisible();
  });

  await t.test(
    "GitHub first, linking requires a fresh session and works when registration closes",
    async () => {
      await using page = await browser.newPage({ baseURL: origin });
      let identity = "sam";
      await mockProviders(page, () => identity);
      const account = page.locator("dd code");
      let user: string;
      {
        await using server = new AsyncDisposableStack();
        await start(server, "open");
        await page.goto("/en");
        await button(page, githubSignIn).click();
        await expect(button(page, connectGoogle)).toBeVisible();
        user = query(`SELECT id FROM "user" WHERE email = 'sam@example.com'`);
        await button(page, Account.signOut).click();
        await rejectImplicitLink(page, googleSignIn);
      }
      await using server = new AsyncDisposableStack();
      await start(server, "closed", { adminIds: [user] });
      await page.goto("/en");
      // Let the account page read the original sign-in time before aging the session.
      // A late check would refresh the page and remove the open connection form.
      const [sessionCheck] = await Promise.all([
        page.waitForResponse(
          (response) =>
            response.url() === `${origin}/api/auth/get-session` &&
            response.request().headers().referer === `${origin}/en/account`,
        ),
        button(page, githubSignIn).click(),
      ]);
      equal(sessionCheck.status(), 200);
      await expect(account).toHaveText(user);
      const previousForm = {
        data: { callbackURL: "/en/account", errorCallbackURL: "/en/account", provider: "google" },
        headers: { "expected-session-id": query("SELECT id FROM session"), origin },
      };
      const link = await page.request.post("/api/auth/link-social", previousForm);
      const state = new URL((await link.json()).url).searchParams.get("state");
      ok(state);
      query("UPDATE session SET created_at = created_at - interval '15 minutes'");
      equal((await page.request.post("/api/auth/link-social", previousForm)).status(), 403);
      await button(page, connectGoogle).click();
      await expect(page.getByText(Account.reauthWarning)).toBeVisible();
      const callback = new URLSearchParams({ code: "sam", state });
      await page.goto(`/api/auth/callback/google?${callback}`);
      await expect(methods(page).getByRole("status")).toHaveText(Account.linkRequiresSignIn);
      equal(query(`SELECT count(*) FROM account WHERE user_id = '${user}'`), "1");
      await expect(button(page, connectGoogle)).toHaveCount(0);
      await expect(
        button(page, Account.reauthenticate.replace("{provider}", "Google")),
      ).toHaveCount(0);
      await button(page, Account.reauthenticate.replace("{provider}", "GitHub")).click();
      await expect(button(page, connectGoogle)).toBeVisible();
      // The login is fresh again, but a form from the previous session is still invalid.
      equal((await page.request.post("/api/auth/link-social", previousForm)).status(), 403);

      // Only Google's verification flag changes between these two attempts.
      const session = query("SELECT id FROM session");
      const accounts = query("SELECT count(*) FROM account");
      identity = "sam-unverified";
      await button(page, connectGoogle).click();
      await expect(page).toHaveURL("/en/account?error=unable_to_link_account");
      await expect(methods(page).getByRole("status")).toHaveText(Account.linkFailed);
      equal(query("SELECT id FROM session"), session);
      equal(query("SELECT count(*) FROM account"), accounts);

      identity = "sam";
      await button(page, connectGoogle).click();
      await expect(methods(page).getByRole("listitem")).toHaveCount(2);
      equal(query("SELECT id FROM session"), session);
      await button(page, Account.signOut).click();
      await button(page, googleSignIn).click();
      await expect(account).toHaveText(user);
      await expect(page.getByRole("link", { name: messages.Admin.title })).toBeVisible();
      await expect(page.getByLabel(Account.name)).toHaveValue("Sam");
      checkLinkedAccounts();
      await button(page, Account.signOut).click();
      await expect(button(page, googleSignIn)).toBeVisible();
    },
  );

  await t.test(
    "a failed provider lookup hides linking choices but allows profile edits",
    async () => {
      await using server = new AsyncDisposableStack();
      await start(server, "open");
      await using page = await browser.newPage({ baseURL: origin });
      await signInDirectly(page, "sam");
      await expect(button(page, connectGoogle)).toBeVisible();

      const unavailable = methods(page).getByText(Account.methodsUnavailable);
      const name = page.getByRole("textbox", { name: Account.name });
      query("REVOKE SELECT ON account FROM starter_app");
      try {
        await page.reload();
        await expect(unavailable).toBeVisible();
        await expect(methods(page).getByRole("button")).toHaveCount(0);
        await expect(page.getByText(Account.noOtherSessions)).toBeVisible();
        await name.fill("Sam Lee");
        await button(page, Account.save).click();
        await expect(page.getByText(Account.nameSaved)).toBeVisible();
      } finally {
        query("GRANT SELECT ON account TO starter_app");
      }

      await page.reload();
      await expect(button(page, connectGoogle)).toBeVisible();
      await expect(unavailable).toHaveCount(0);
      await expect(name).toHaveValue("Sam Lee");
    },
  );

  await t.test("signing in again cannot switch accounts or register a new one", async () => {
    await using server = new AsyncDisposableStack();
    seedLinkedUsers();
    await start(server, "open");
    await using page = await browser.newPage({ baseURL: origin });
    let identity = "sam";
    await mockProviders(page, () => identity);
    await page.goto("/en");
    await button(page, googleSignIn).click();
    await expect(page.getByText(Account.noOtherSessions)).toBeVisible();
    const original = query("SELECT id, user_id FROM session");
    query("UPDATE session SET created_at = created_at - interval '15 minutes'");
    for (identity of ["alex", "new"]) {
      await page.goto("/en/account");
      await button(page, Account.reauthenticate.replace("{provider}", "Google")).click();
      await expect(methods(page).getByRole("status")).toHaveText(Account.reauthFailed);
      equal(query("SELECT id, user_id FROM session"), original);
      equal(query('SELECT count(*) FROM "user"'), "2");
    }
    await button(page, Account.signOut).click();
    await expect(button(page, googleSignIn)).toBeVisible();
  });

  await t.test("Google alone supports sign-in and reauthentication without GitHub", async () => {
    await using server = new AsyncDisposableStack();
    seedLinkedUsers();
    const googleOnly = application().createServer(runtime, ["google"]);
    await googleOnly(server, "closed");
    await using page = await browser.newPage({ baseURL: origin });
    let identity = "new";
    await mockProviders(page, () => identity);
    const status = page.getByRole("status");
    await page.goto("/en");
    await expect(button(page, githubSignIn)).toHaveCount(0);
    equal((await page.request.get("/api/auth/callback/github")).status(), 404);
    equal((await page.request.post("/api/auth/link-social")).status(), 404);
    await button(page, googleSignIn).click();
    await expect(status).toHaveText(Home.registrationDisabled);
    identity = "sam";
    await button(page, googleSignIn).click();
    await expect(methods(page).getByRole("listitem")).toHaveText("Google");
    await expect(button(page, connectGitHub)).toHaveCount(0);
    query("UPDATE session SET created_at = created_at - interval '15 minutes'");
    await page.reload();
    await expect(page.getByRole("button", { name: /GitHub/ })).toHaveCount(0);
    await button(page, Account.reauthenticate.replace("{provider}", "Google")).click();
    await expect(page.getByText(Account.noOtherSessions)).toBeVisible();
    await button(page, Account.signOut).click();
    await expect(button(page, googleSignIn)).toBeVisible();
    query(`UPDATE "user" SET banned = true WHERE email = 'sam@example.com'`);
    await button(page, googleSignIn).click();
    await expect(status).toHaveText(Home.banned);
    equal(query("SELECT count(*) FROM session"), "0");
  });
});
