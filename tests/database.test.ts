import { deepStrictEqual, equal, match, ok, rejects } from "node:assert/strict";
import { execFileSync, spawnSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { editBan, revokeSessions, updateDisplayName } from "../src/db/admin.ts";
import { closeDb, getDb } from "../src/db/client.ts";
import { connectEmail } from "../src/db/email-otp.ts";
import { listSecurityEvents } from "../src/db/security-events.ts";
import { revokeOtherSessions } from "../src/db/sessions.ts";
import { getUserPreferences, saveCommunicationLocale } from "../src/db/user-preferences.ts";
import { authEnvironment, projectRoot, testEnvironment } from "./env.ts";
import { startPostgres } from "./postgres.ts";

test("migrations, runtime access and certificate checks on disposable PostgreSQL", async (t) => {
  await using resources = new AsyncDisposableStack();
  const { certificate, migrate, migration, query, runtime } = await startPostgres(resources);
  // Reapplying the migrations must succeed on an initialized database.
  migrate();
  const env = testEnvironment(process.env);
  equal(query("SELECT has_schema_privilege('starter_app', 'public', 'CREATE')"), "f");
  equal(
    query(
      `SELECT has_table_privilege('starter_app', '"user"', 'DELETE')
          OR has_table_privilege('starter_app', 'account', 'DELETE')`,
    ),
    "f",
    "The runtime role must not delete users or accounts",
  );
  query(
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

  await t.test("concurrent first saves share one preference row owned by the user", async () => {
    query(`INSERT INTO "user" (id, name, email) VALUES ('prefs', 'Pat', 'pat@example.com')`);
    deepStrictEqual(await getUserPreferences("prefs"), { communicationLocale: null });
    equal(query("SELECT count(*) FROM user_preferences"), "0");
    await Promise.all([
      saveCommunicationLocale("prefs", "he"),
      saveCommunicationLocale("prefs", "en"),
    ]);
    equal(query("SELECT count(*) FROM user_preferences WHERE user_id = 'prefs'"), "1");
    equal(
      query(`SELECT has_column_privilege('starter_app', 'user_preferences', 'user_id', 'UPDATE')
        OR has_table_privilege('starter_app', 'user_preferences', 'DELETE, TRUNCATE')`),
      "f",
    );
    query(`DELETE FROM "user" WHERE id = 'prefs'`);
    equal(query("SELECT count(*) FROM user_preferences"), "0");
  });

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
      query(
        `SELECT string_agg(column_name, ',' ORDER BY column_name)
          FROM information_schema.columns
          WHERE table_schema = 'public' AND table_name = 'audit_event'`,
      ),
      "action,actor_id,affected_sessions,created_at,id,target_id",
    );
    equal(
      query(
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
      query("SELECT actor_id, target_id, action, affected_sessions FROM audit_event"),
      "test|other|revokeSession|1",
    );
  });

  await t.test(
    "personal revocation needs a live owner session and deletes atomically",
    async (t) => {
      query(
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
      query("UPDATE session SET id = 'replacement' WHERE id = 'current'");
      equal(await revokeOtherSessions("current", { scope: "all" }), false);
      const { mock } = t.mock.method(getDb().$client, "query");
      equal(await revokeOtherSessions("replacement", { scope: "all" }), true);
      equal(mock.callCount(), 1);
      match(mock.calls[0]?.arguments[0] ?? "", /^\s*delete\b/i);
      equal(
        query("SELECT string_agg(id, ',' ORDER BY id) FROM session"),
        "expired,foreign,replacement",
      );
      equal(query("SELECT count(*) FROM audit_event"), "1");
    },
  );

  await t.test("concurrent email confirmations connect the address only once", async () => {
    const email = "alex@example.com";
    equal(await connectEmail("expired", email), "invalid");
    equal(await connectEmail("foreign", email), "invalid");

    const results = await Promise.all([
      connectEmail("replacement", email),
      connectEmail("replacement", email),
    ]);
    deepStrictEqual(results.sort(), ["alreadyConnected", "connected"]);

    equal(await connectEmail("expired", email), "invalid");
    equal(await connectEmail("foreign", email), "invalid");
  });

  await t.test("only a live session can read its owner's latest 20 events in order", async () => {
    equal(
      query(
        `SELECT has_any_column_privilege('starter_app', 'security_event', 'UPDATE')
          OR has_table_privilege('starter_app', 'security_event', 'DELETE, TRUNCATE')
          OR has_column_privilege('starter_app', 'security_event', 'id', 'INSERT')
          OR has_column_privilege('starter_app', 'security_event', 'created_at', 'INSERT')`,
      ),
      "f",
    );
    query(
      `INSERT INTO security_event (user_id, action, provider, created_at)
        SELECT 'test', 'signIn', n::text, now() FROM generate_series(1, 21) AS n;
       INSERT INTO security_event (user_id, action) VALUES ('other', 'signOut');`,
    );
    const events = await listSecurityEvents("replacement");
    equal(events.length, 20);
    equal(events[0]?.provider, "21");
    equal(events.at(-1)?.provider, "2");
    equal((await listSecurityEvents("expired")).length, 0);
    equal((await listSecurityEvents("current")).length, 0);
  });

  await t.test("invitation cleanup removes invitations at expiry and keeps valid ones", () => {
    const cleanup = readFileSync(
      new URL("../scripts/cleanup-invitations.sql", import.meta.url),
      "utf8",
    );
    query(
      `BEGIN;
       SET LOCAL TIME ZONE 'America/Los_Angeles';
       INSERT INTO invitation (code_hash, expires_at) VALUES
         ('cleanup-expired', now() - interval '1 millisecond'),
         ('cleanup-boundary', now()),
         ('cleanup-soon', now() + interval '1 millisecond'),
         ('cleanup-later', now() + interval '1 day');
       SET LOCAL ROLE starter_app;
       ${cleanup}
       COMMIT;`,
    );
    equal(
      query(`SELECT string_agg(code_hash, ',' ORDER BY expires_at)
        FROM invitation
        WHERE code_hash IN ('cleanup-expired', 'cleanup-boundary', 'cleanup-soon', 'cleanup-later')`),
      "cleanup-soon,cleanup-later",
    );
  });

  await t.test("event cleanup honors the configured window and keeps the exact boundary", () => {
    const cleanup = readFileSync(new URL("../scripts/cleanup-audit.sql", import.meta.url), "utf8");
    const retained = "SELECT string_agg(target_id, ',' ORDER BY target_id) FROM audit_event";
    const personal = `SELECT string_agg(action::text, ',' ORDER BY created_at)
      FROM security_event WHERE user_id = 'other'`;
    query(
      `CREATE ROLE starter_retention;
       GRANT USAGE ON SCHEMA public TO starter_retention;
       GRANT DELETE, SELECT (created_at) ON audit_event, security_event TO starter_retention;
       BEGIN;
       INSERT INTO security_event (user_id, action, created_at)
         VALUES ('other', 'signIn', now() - interval '2160 hours 1 second'),
                ('other', 'revokeAll', now() - interval '2160 hours');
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
    equal(query(retained), "boundary,eight-days,other");
    equal(query(personal), "revokeAll,signOut");

    query(
      `SET ROLE starter_retention;
       \\set retention_days 7
       ${cleanup}`,
    );
    equal(query(retained), "other");
    equal(query(personal), "signOut");
  });

  await t.test(
    "unchanged, expired and unaudited edits leave the user and audit log intact",
    async () => {
      const ids = { actorId: "test", targetId: "other" };
      equal(await updateDisplayName(ids, "Sam", "Sam"), false);
      equal(await editBan(ids, 0, "New reason", null), false);
      query(`UPDATE "user" SET banned = true, ban_reason = 'Original', ban_revision = 1,
      ban_expires = (now() AT TIME ZONE 'UTC') - interval '1 day' WHERE id = 'other'`);
      equal(await editBan(ids, 1, "New reason", null), false);
      query(`UPDATE "user" SET ban_expires = NULL WHERE id = 'other'`);
      equal(await editBan(ids, 1, "Original", "keep"), false);
      query("REVOKE INSERT (action) ON audit_event FROM starter_app");
      try {
        await rejects(updateDisplayName(ids, "Sam", "Replacement"));
        await rejects(editBan(ids, 1, "Replacement", "keep"));
      } finally {
        query("GRANT INSERT (action) ON audit_event TO starter_app");
      }
      equal(
        query(`SELECT name, ban_reason, ban_revision FROM "user" WHERE id = 'other'`),
        "Sam|Original|1",
      );
      equal(query("SELECT count(*) FROM audit_event"), "1");
    },
  );

  await t.test("ban edits check expiry and start the new duration after locking", async (t) => {
    const ids = { actorId: "test", targetId: "timed" };
    query(`INSERT INTO "user" (id, name, email, banned, ban_reason)
      VALUES ('timed', 'Timed', 'timed@example.com', true, 'Original')`);
    const day = 86_400_000;
    let now = Date.UTC(2030, 0, 1);
    t.mock.method(Date, "now", () => now);

    const pool = getDb().$client;
    const editAfterWait = async (revision: number, waitMs: number): Promise<boolean> => {
      const { pending } = await pool.transaction(async (tx) => {
        const lock = await tx.query(
          `SELECT pg_backend_pid() FROM "user" WHERE id = 'timed' FOR UPDATE`,
        );
        const holder = lock.rows[0]?.[0];
        ok(typeof holder === "number");
        const pending = pool.outsideTransaction(() => editBan(ids, revision, "Revised", day));
        const blocked = `SELECT EXISTS (
          SELECT FROM pg_stat_activity WHERE usename = 'starter_app'
            AND ${holder} = ANY(pg_blocking_pids(pid))
        )`;
        await t.waitFor(() => equal(query(blocked), "t"));
        now += waitMs;

        return { pending };
      });

      return pending;
    };

    equal(await editAfterWait(0, 30_000), true);
    const state = `SELECT ban_revision, (extract(epoch FROM ban_expires) * 1000)::bigint
      FROM "user" WHERE id = 'timed'`;
    const expected = `1|${now + day}`;
    equal(query(state), expected);
    // Submit one millisecond before expiry and release the lock one millisecond after.
    now += day - 1;
    equal(await editAfterWait(1, 2), false);
    equal(query(state), expected);
    equal(query("SELECT action FROM audit_event WHERE target_id = 'timed'"), "editBan");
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
