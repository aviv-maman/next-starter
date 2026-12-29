import { equal, match, ok } from "node:assert/strict";
import { execFileSync, spawnSync } from "node:child_process";
import { randomBytes } from "node:crypto";
import { once } from "node:events";
import { existsSync, mkdtempDisposableSync, readFileSync, writeFileSync } from "node:fs";
import { createServer } from "node:net";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { projectRoot, testEnvironment } from "./env.ts";

async function availablePort(): Promise<string> {
  await using server = createServer();
  server.listen(0, "127.0.0.1");
  await once(server, "listening");
  const address = server.address();
  ok(address && typeof address === "object");

  return String(address.port);
}

test("migrations, runtime access and certificate checks on disposable PostgreSQL", async () => {
  using directory = mkdtempDisposableSync(join(tmpdir(), "next-starter-"));
  const port = await availablePort();
  const env = testEnvironment(process.env);
  const local = { cwd: directory.path, env, timeout: 30_000 };
  const owner = randomBytes(24).toString("hex");
  const migrator = randomBytes(24).toString("hex");
  const app = randomBytes(24).toString("hex");
  writeFileSync(join(directory.path, "password"), owner, { mode: 0o600 });
  execFileSync(
    "initdb",
    [
      "-D",
      "data",
      "-U",
      "owner",
      "--auth=scram-sha-256",
      "--pwfile=password",
      "--no-sync",
      "--locale=C",
      "--encoding=UTF8",
    ],
    local,
  );
  execFileSync(
    "openssl",
    [
      "req",
      "-x509",
      "-newkey",
      "rsa:2048",
      "-nodes",
      "-days",
      "1",
      "-subj",
      "/CN=wrong.example.invalid",
      "-addext",
      "subjectAltName=DNS:wrong.example.invalid",
      "-keyout",
      "data/server.key",
      "-out",
      "data/server.crt",
    ],
    { ...local, stdio: "ignore" },
  );

  const sql = (database: string, input: string): string =>
    execFileSync(
      "psql",
      ["-XAtw", "-v", "ON_ERROR_STOP=1", "-h", "127.0.0.1", "-p", port, "-U", "owner", database],
      { ...local, encoding: "utf8", env: { ...env, PGPASSWORD: owner }, input },
    ).trim();

  const options = `-h 127.0.0.1 -p ${port} -c unix_socket_directories= -c ssl=on`;
  let started = false;
  try {
    // Give pg_ctl its own deadline before the process timeout. Avoid inherited pipes on Windows.
    const start = spawnSync(
      "pg_ctl",
      ["-D", "data", "-l", "server.log", "-o", options, "-w", "-t", "20", "start"],
      { ...local, stdio: "ignore" },
    );
    if (start.status !== 0) {
      const log = join(directory.path, "server.log");
      const output = existsSync(log) ? readFileSync(log, "utf8") : "";
      const cause = output.match(/(?:FATAL|PANIC):\s*([^\r\n]+)/)?.[1];
      const detail = cause?.replaceAll(/"[^"]*"/g, "[redacted]").slice(0, 180);
      const status = start.error && "code" in start.error ? start.error.code : start.status;
      throw new Error(`PostgreSQL startup failed (${status}): ${detail ?? "no fatal log entry"}`);
    }
    started = true;
    sql(
      "postgres",
      `
      CREATE ROLE migrator LOGIN PASSWORD '${migrator}';
      CREATE ROLE starter_app LOGIN PASSWORD '${app}';
      CREATE DATABASE starter OWNER migrator;
      REVOKE CONNECT, TEMPORARY ON DATABASE starter FROM PUBLIC;
      GRANT CONNECT ON DATABASE starter TO starter_app;`,
    );
    sql(
      "starter",
      `
      REVOKE CREATE ON SCHEMA public FROM PUBLIC;
      GRANT USAGE ON SCHEMA public TO starter_app;`,
    );

    const target = `127.0.0.1:${port}/starter`;
    const migration = `postgresql://migrator:${migrator}@${target}`;
    for (let run = 0; run < 2; run++) {
      execFileSync(process.execPath, ["--run", "db:migrate"], {
        cwd: projectRoot,
        env: { ...env, MIGRATION_DATABASE_URL: migration },
        timeout: 30_000,
      });
    }
    sql(
      "starter",
      `
      GRANT SELECT, INSERT, UPDATE ON "user", account TO starter_app;
      GRANT SELECT, INSERT, UPDATE, DELETE ON session, verification TO starter_app;`,
    );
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
        VALUES ('session', 'synthetic', 'test', now() + interval '1 day', now());
      DELETE FROM session WHERE user_id = 'test';
      ROLLBACK;`,
    );

    const runtimeArgs = ["--conditions=react-server", "scripts/check-db.ts"];
    const runtime = `postgresql://starter_app:${app}@${target}`;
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
            ...(trusted && { NODE_EXTRA_CA_CERTS: join(directory.path, "data/server.crt") }),
          },
          timeout: 15_000,
        });
        const diagnostics = result.stdout + result.stderr;
        ok(
          !diagnostics.includes(app) && !diagnostics.includes(migrator),
          "Password in diagnostics",
        );
        equal(result.status, 1, `${variable} must reject the test certificate`);
        match(
          diagnostics,
          trusted ? /ERR_TLS_CERT_ALTNAME_INVALID/ : /self[- ]signed certificate/i,
        );
      }
    }
  } finally {
    // A timed-out start can leave a running server.
    if (started || spawnSync("pg_ctl", ["-D", "data", "status"], local).status === 0) {
      execFileSync("pg_ctl", ["-D", "data", "-m", "fast", "-w", "stop"], local);
    }
  }
});
