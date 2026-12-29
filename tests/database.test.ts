import { equal, match, ok } from "node:assert/strict";
import { execFileSync, spawnSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { revokeSessions } from "../src/db/admin.ts";
import { closeDb, getDb } from "../src/db/client.ts";
import { revokeOtherSessions } from "../src/db/sessions.ts";
import { authEnvironment, projectRoot, testEnvironment } from "./env.ts";
import { startPostgres } from "./postgres.ts";

test("migrations, runtime access and certificate checks on disposable PostgreSQL", async (t) => {
  await using resources = new AsyncDisposableStack();
  const { certificate, migration, runtime, sql } = await startPostgres(resources);
  const env = testEnvironment(process.env);
  equal(sql("starter", "SELECT has_schema_privilege('starter_app', 'public', 'CREATE')"), "f");
  equal(
    sql(
      "starter",
      `SELECT has_table_privilege('starter_app', '"user"', 'DELETE')
          OR has_table_privilege('starter_app', 'account', 'DELETE')`,
    ),
    "f",
    "The runtime role must not delete users or accounts",
  );
  sql(
    "starter",
    `
      BEGIN;
      SET LOCAL ROLE starter_app;
      INSERT INTO "user" (id, name, email) VALUES
        ('test', 'Alex', 'alex@example.com'), ('other', 'Sam', 'sam@example.com');
      INSERT INTO account (id, provider_id, account_id, user_id, updated_at)
        VALUES ('account', 'github', '42', 'test', now()), ('other', 'google', '42', 'other', now());
      DO $$
      DECLARE violated text;
      BEGIN
        INSERT INTO account (id, provider_id, account_id, user_id, updated_at)
          VALUES ('duplicate', 'github', '42', 'other', now());
        RAISE EXCEPTION 'Two users claimed the same provider identity';
      EXCEPTION WHEN unique_violation THEN
        GET STACKED DIAGNOSTICS violated = CONSTRAINT_NAME;
        IF violated <> 'account_provider_id_account_id_unique' THEN RAISE; END IF;
      END $$;
      INSERT INTO session (id, token, user_id, expires_at, updated_at)
        VALUES ('session', 'synthetic', 'other', now() + interval '1 day', now());
      COMMIT;`,
  );

  // Load the application's adapter only after pointing it at the disposable database.
  t.mock.property(process, "env", {
    ...env,
    ...authEnvironment("http://127.0.0.1", runtime),
    REGISTRATION_MODE: "closed",
  });
  resources.defer(closeDb);
  const { auth } = await import("../src/lib/auth.ts");
  const { internalAdapter } = await auth.$context;

  await t.test("findSession reads the session and user in one SELECT", async (t) => {
    const { mock } = t.mock.method(getDb().$client, "query");
    const session = await internalAdapter.findSession("synthetic");
    equal(session?.user.id, "other");
    equal(mock.callCount(), 1);
    match(mock.calls[0]?.arguments[0] ?? "", /^\s*select\b/i);
  });

  await t.test("findAccountOwnerByKey reads the account and user in one SELECT", async (t) => {
    const { mock } = t.mock.method(getDb().$client, "query");
    const owner = await internalAdapter.findAccountOwnerByKey({
      accountId: "42",
      providerId: "github",
    });
    ok(owner?.kind === "owned");
    equal(owner.user.id, "test");
    equal(mock.callCount(), 1);
    match(mock.calls[0]?.arguments[0] ?? "", /^\s*select\b/i);
  });

  await t.test("the runtime role can only append the four audit fields", () => {
    equal(
      sql(
        "starter",
        `SELECT string_agg(column_name, ',' ORDER BY column_name)
          FROM information_schema.columns
          WHERE table_schema = 'public' AND table_name = 'audit_event'`,
      ),
      "action,actor_id,affected_sessions,created_at,id,target_id",
    );
    equal(
      sql(
        "starter",
        `SELECT has_any_column_privilege('starter_app', 'audit_event', 'SELECT, UPDATE')
          OR has_table_privilege('starter_app', 'audit_event', 'DELETE, TRUNCATE')
          OR has_column_privilege('starter_app', 'audit_event', 'id', 'INSERT')
          OR has_column_privilege('starter_app', 'audit_event', 'created_at', 'INSERT')
          OR has_any_column_privilege('starter_issuer', 'audit_event', 'SELECT, INSERT, UPDATE')
          OR has_table_privilege('starter_issuer', 'audit_event', 'DELETE, TRUNCATE')`,
      ),
      "f",
    );
  });

  await t.test("only a successful revocation for the session owner creates an event", async () => {
    const target = { actorId: "test", targetId: "other" };
    equal(await revokeSessions({ actorId: "other", targetId: "test" }, "session"), false);
    equal(await revokeSessions(target, "session"), true);
    equal(await revokeSessions(target, "session"), false);
    equal(await revokeSessions(target), false);
    equal(
      sql("starter", "SELECT actor_id, target_id, action, affected_sessions FROM audit_event"),
      "test|other|revokeSession|1",
    );
  });

  await t.test(
    "personal revocation needs a live owner session and deletes atomically",
    async (t) => {
      sql(
        "starter",
        `INSERT INTO session (id, token, user_id, expires_at, updated_at)
       SELECT id, 'synthetic-' || id, owner, (now() AT TIME ZONE 'UTC') + duration, now()
       FROM (VALUES ('current', 'test', interval '1 day'), ('first', 'test', interval '1 day'),
         ('second', 'test', interval '1 day'), ('expired', 'test', interval '-1 day'),
         ('foreign', 'other', interval '1 day')) AS sessions(id, owner, duration)`,
      );
      for (const sessionId of ["current", "foreign", "expired"]) {
        equal(await revokeOtherSessions("current", { scope: "one", sessionId }), false);
      }
      equal(await revokeOtherSessions("expired", { scope: "all" }), false);
      // A replacement committed between the auth check and the DELETE.
      sql("starter", "UPDATE session SET id = 'replacement' WHERE id = 'current'");
      equal(await revokeOtherSessions("current", { scope: "all" }), false);
      const { mock } = t.mock.method(getDb().$client, "query");
      equal(await revokeOtherSessions("replacement", { scope: "all" }), true);
      equal(mock.callCount(), 1);
      match(mock.calls[0]?.arguments[0] ?? "", /^\s*delete\b/i);
      equal(
        sql("starter", "SELECT string_agg(id, ',' ORDER BY id) FROM session"),
        "expired,foreign,replacement",
      );
      equal(sql("starter", "SELECT count(*) FROM audit_event"), "1");
    },
  );

  await t.test("audit cleanup honors the configured window and keeps the exact boundary", () => {
    const cleanup = readFileSync(new URL("../scripts/cleanup-audit.sql", import.meta.url), "utf8");
    const retained = "SELECT string_agg(target_id, ',' ORDER BY target_id) FROM audit_event";
    sql(
      "starter",
      `CREATE ROLE starter_retention;
       GRANT USAGE ON SCHEMA public TO starter_retention;
       GRANT DELETE, SELECT (created_at) ON audit_event TO starter_retention;
       BEGIN;
       INSERT INTO audit_event (actor_id, target_id, action, affected_sessions, created_at)
         VALUES ('test', 'old', 'ban', 0, now() - interval '2160 hours 1 second'),
                ('test', 'boundary', 'ban', 0, now() - interval '2160 hours'),
                ('test', 'eight-days', 'ban', 0, now() - interval '8 days');
       SET LOCAL ROLE starter_retention;
       SET LOCAL TIME ZONE 'America/Los_Angeles';
       \\set retention_days 0
       ${cleanup}
       \\set retention_days 90
       ${cleanup}
       COMMIT;`,
    );
    equal(sql("starter", retained), "boundary,eight-days,other");

    sql(
      "starter",
      `SET ROLE starter_retention;
       \\set retention_days 7
       ${cleanup}`,
    );
    equal(sql("starter", retained), "other");
  });

  const runtimeArgs = ["--conditions=react-server", "scripts/check-db.ts"];
  execFileSync(process.execPath, runtimeArgs, {
    cwd: projectRoot,
    env: { ...env, DATABASE_URL: runtime },
    timeout: 15_000,
  });

  // localhost requires TLS. Trusting the test certificate must still check its hostname.
  for (const [variable, connection, args] of [
    ["DATABASE_URL", runtime, runtimeArgs],
    ["MIGRATION_DATABASE_URL", migration, ["--run", "db:migrate"]],
  ] as const) {
    for (const trusted of [false, true]) {
      const result = spawnSync(process.execPath, args, {
        cwd: projectRoot,
        encoding: "utf8",
        env: {
          ...env,
          [variable]: connection.replace("127.0.0.1", "localhost"),
          NODE_OPTIONS: "--dns-result-order=ipv4first",
          ...(trusted && { NODE_EXTRA_CA_CERTS: certificate }),
        },
        timeout: 15_000,
      });
      const diagnostics = result.stdout + result.stderr;
      ok(
        !diagnostics.includes(new URL(runtime).password) &&
          !diagnostics.includes(new URL(migration).password),
        "Password in diagnostics",
      );
      equal(result.status, 1, `${variable} must reject the test certificate`);
      match(diagnostics, trusted ? /ERR_TLS_CERT_ALTNAME_INVALID/ : /self[- ]signed certificate/i);
    }
  }
});
