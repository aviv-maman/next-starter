import { ok } from "node:assert/strict";
import { execFileSync, spawnSync } from "node:child_process";
import { randomBytes } from "node:crypto";
import { once } from "node:events";
import { existsSync, mkdtempDisposableSync, readFileSync, writeFileSync } from "node:fs";
import { createServer } from "node:net";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { projectRoot, testEnvironment } from "./env.ts";

async function availablePort(): Promise<string> {
  await using server = createServer();
  server.listen(0, "127.0.0.1");
  await once(server, "listening");
  const address = server.address();
  ok(address && typeof address === "object");

  return String(address.port);
}

export async function startPostgres(resources: AsyncDisposableStack): Promise<{
  certificate: string;
  issuer: string;
  migrate: () => void;
  migration: string;
  runtime: string;
  query: (statement: string) => string;
}> {
  const directory = resources.use(mkdtempDisposableSync(join(tmpdir(), "next-starter-")));
  const port = await availablePort();
  const env = testEnvironment(process.env);
  const local = { cwd: directory.path, env, timeout: 30_000 };
  for (const tool of ["postgres", "initdb", "pg_ctl", "psql"]) {
    const version = execFileSync(tool, ["--version"], { ...local, encoding: "utf8" }).trim();
    if (!version.includes("(PostgreSQL) 19.")) {
      throw new Error(`Expected PostgreSQL 19 on PATH for ${tool}, found ${version}`);
    }
  }

  const owner = randomBytes(24).toString("hex");
  const migrator = randomBytes(24).toString("hex");
  const app = randomBytes(24).toString("hex");
  const issuer = randomBytes(24).toString("hex");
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
  resources.defer(() => {
    // A timed-out start can leave a running server.
    if (started || spawnSync("pg_ctl", ["-D", "data", "status"], local).status === 0) {
      execFileSync("pg_ctl", ["-D", "data", "-m", "fast", "-w", "stop"], local);
    }
  });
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
      CREATE ROLE starter_issuer LOGIN PASSWORD '${issuer}';
      CREATE DATABASE starter OWNER migrator;
      REVOKE CONNECT, TEMPORARY ON DATABASE starter FROM PUBLIC;
      GRANT CONNECT ON DATABASE starter TO starter_app, starter_issuer;`,
  );
  const query = (statement: string): string => sql("starter", statement);
  query(
    `
      REVOKE CREATE ON SCHEMA public FROM PUBLIC;
      GRANT USAGE ON SCHEMA public TO starter_app, starter_issuer;`,
  );

  const target = `127.0.0.1:${port}/starter`;
  const migration = `postgresql://migrator:${migrator}@${target}`;
  const migrate = (): void => {
    execFileSync(process.execPath, ["--run", "db:migrate"], {
      cwd: projectRoot,
      env: { ...env, MIGRATION_DATABASE_URL: migration },
      timeout: 30_000,
    });
  };
  migrate();
  query(
    `
      GRANT SELECT, INSERT, UPDATE ON "user", account TO starter_app;
      GRANT SELECT, INSERT (user_id, communication_locale), UPDATE (communication_locale)
        ON user_preferences TO starter_app;
      GRANT SELECT, INSERT, UPDATE, DELETE ON session, verification TO starter_app;
      GRANT SELECT, DELETE ON invitation TO starter_app;
      GRANT SELECT, INSERT (action, provider, user_id) ON security_event TO starter_app;
      GRANT INSERT (action, actor_id, target_id, affected_sessions) ON audit_event TO starter_app;
      GRANT INSERT, SELECT (id, expires_at), DELETE ON invitation TO starter_issuer;`,
  );

  return {
    certificate: join(directory.path, "data/server.crt"),
    issuer: `postgresql://starter_issuer:${issuer}@${target}`,
    migrate,
    migration,
    query,
    runtime: `postgresql://starter_app:${app}@${target}`,
  };
}
