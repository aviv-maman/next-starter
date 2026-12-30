import { deepStrictEqual, equal, throws } from "node:assert/strict";
import { test } from "node:test";
import {
  PHASE_DEVELOPMENT_SERVER,
  PHASE_PRODUCTION_BUILD,
  PHASE_PRODUCTION_SERVER,
} from "next/constants.js";
import nextConfig from "../../next.config.ts";
import { databaseSsl, getEmailConfig, validateRuntimeEnv } from "../../src/env.ts";

const required = {
  BETTER_AUTH_SECRET: "s".repeat(32),
  BETTER_AUTH_URL: "https://app.example.com",
  DATABASE_URL: "postgresql://localhost/starter",
  REGISTRATION_MODE: "invitation",
};
const github = { GITHUB_CLIENT_ID: "github", GITHUB_CLIENT_SECRET: "sentinel" };
const google = { GOOGLE_CLIENT_ID: "google", GOOGLE_CLIENT_SECRET: "sentinel" };
const runtime = { ...required, ...github };

test("startup requires the database, auth settings and an explicit registration mode", () => {
  for (const field of Object.keys(required)) {
    for (const value of [undefined, "", " "]) {
      throws(() => validateRuntimeEnv({ ...runtime, [field]: value }), {
        message: `Invalid environment variables: ${field}`,
      });
    }
  }
  throws(
    () => validateRuntimeEnv({ ...runtime, BETTER_AUTH_SECRET: "s".repeat(31) }),
    /BETTER_AUTH_SECRET/,
  );

  for (const mode of ["open", "invitation", "closed"]) {
    equal(validateRuntimeEnv({ ...runtime, REGISTRATION_MODE: mode }).REGISTRATION_MODE, mode);
  }

  for (const mode of ["", " ", "Open", "closed ", "unknown"]) {
    throws(() => validateRuntimeEnv({ ...runtime, REGISTRATION_MODE: mode }), /REGISTRATION_MODE/);
  }
});

test("either or both providers can be enabled, with no partial credentials", () => {
  throws(() => validateRuntimeEnv(required), /at least one sign-in provider/);
  equal(validateRuntimeEnv(runtime).GOOGLE_CLIENT_ID, "");
  equal(validateRuntimeEnv({ ...required, ...google }).GITHUB_CLIENT_ID, "");
  const both = { ...github, ...google };
  equal(validateRuntimeEnv({ ...required, ...both }).GOOGLE_CLIENT_ID, "google");
  for (const field of Object.keys(both)) {
    for (const value of [undefined, " "]) {
      throws(() => validateRuntimeEnv({ ...required, ...both, [field]: value }), {
        message: /^(?!.*sentinel).*CLIENT_/,
      });
    }
  }
});

test("email is optional and remote SMTP requires a sender and complete credentials", () => {
  const smtp = {
    EMAIL_FROM: "sender@example.com",
    SMTP_HOST: "smtp.example.com",
    SMTP_PASSWORD: "private-marker",
    SMTP_PORT: "465",
    SMTP_USER: "synthetic-user",
  };
  equal(getEmailConfig({}), undefined);
  equal(getEmailConfig(Object.fromEntries(Object.keys(smtp).map((key) => [key, ""]))), undefined);
  equal(getEmailConfig(smtp)?.SMTP_PORT, 465);
  validateRuntimeEnv({ ...runtime, ...smtp, SMTP_PORT: "587" });

  for (const field of Object.keys(smtp)) {
    throws(() => validateRuntimeEnv({ ...runtime, ...smtp, [field]: "" }), {
      message: /^(?!.*private-marker).*(EMAIL_FROM|SMTP_)/,
    });
  }
  for (const port of ["0", "65536", "1.5", "5e2"]) {
    throws(() => getEmailConfig({ ...smtp, SMTP_PORT: port }), /SMTP_PORT/);
  }
  throws(
    () => getEmailConfig({ ...smtp, EMAIL_FROM: "a@example.com,b@example.com" }),
    /EMAIL_FROM/,
  );
  throws(() => getEmailConfig({ ...smtp, SMTP_HOST: "smtp://smtp.example.com" }), /SMTP_HOST/);
});

test("email sign-in requires explicit opt-in and SMTP, and can be the only method", () => {
  const smtp = { EMAIL_FROM: "sender@example.com", SMTP_HOST: "127.0.0.1", SMTP_PORT: "1025" };
  equal(validateRuntimeEnv({ ...runtime, ...smtp }).EMAIL_OTP_ENABLED, false);
  equal(
    validateRuntimeEnv({ ...required, ...smtp, EMAIL_OTP_ENABLED: "true" }).EMAIL_OTP_ENABLED,
    true,
  );
  throws(() => validateRuntimeEnv({ ...runtime, EMAIL_OTP_ENABLED: "true" }), /SMTP/);
  throws(
    () => validateRuntimeEnv({ ...required, ...smtp, EMAIL_OTP_ENABLED: "false" }),
    /at least one/,
  );
  throws(
    () => validateRuntimeEnv({ ...runtime, ...smtp, EMAIL_OTP_ENABLED: "yes" }),
    /EMAIL_OTP_ENABLED/,
  );
});

test("only a loopback mail catcher can omit credentials", () => {
  const local = { EMAIL_FROM: "sender@example.com", SMTP_HOST: "127.0.0.1", SMTP_PORT: "1025" };
  validateRuntimeEnv({ ...runtime, ...local });
  validateRuntimeEnv({ ...runtime, ...local, SMTP_HOST: "::1" });
  for (const host of ["localhost", "127.0.0.1.example.com", "192.0.2.1", "smtp.example.com"]) {
    throws(() => getEmailConfig({ ...local, SMTP_HOST: host }), /SMTP/);
  }
  throws(() => getEmailConfig({ ...local, SMTP_PORT: "465" }), /SMTP/);
  throws(() => getEmailConfig({ ...local, SMTP_PASSWORD: "secret", SMTP_USER: "user" }), /SMTP/);
});

test("only server phases enforce runtime settings", () => {
  const original = process.env.DATABASE_URL;
  try {
    delete process.env.DATABASE_URL;
    nextConfig(PHASE_PRODUCTION_BUILD);
    throws(() => nextConfig(PHASE_DEVELOPMENT_SERVER), /DATABASE_URL/);
    throws(() => nextConfig(PHASE_PRODUCTION_SERVER), /DATABASE_URL/);
  } finally {
    if (original === undefined) delete process.env.DATABASE_URL;
    else process.env.DATABASE_URL = original;
  }
});

test("administrator access defaults to nobody and trims the configured IDs", () => {
  deepStrictEqual(validateRuntimeEnv(runtime).ADMIN_USER_IDS, []);
  deepStrictEqual(validateRuntimeEnv({ ...runtime, ADMIN_USER_IDS: "  " }).ADMIN_USER_IDS, []);
  deepStrictEqual(validateRuntimeEnv({ ...runtime, ADMIN_USER_IDS: "a, b, ,c" }).ADMIN_USER_IDS, [
    "a",
    "b",
    "c",
  ]);
});

test("database URLs need a PostgreSQL host and a database name", () => {
  const encoded = "postgresql://user%40app:p%3F%23%25@localhost:5432/my%20db";
  equal(validateRuntimeEnv({ ...runtime, DATABASE_URL: encoded }).DATABASE_URL, encoded);

  for (const url of [
    "invalid",
    "https://example.com/starter",
    "postgres://localhost:0/starter",
    "postgres://user%zz@localhost/starter",
    "postgres://user:private%2@localhost/starter",
    "postgres://user%00@localhost/starter",
    "postgres://user:private%00@localhost/starter",
    "postgres://local%00host/starter",
    "postgres://localhost/starter%00",
    "postgres://localhost/starter\0",
    "postgres://localhost/starter%FF",
    "postgres://localhost/starter?",
    "postgres://localhost/starter#",
    "postgres:///db",
    "postgres://localhost/",
    "postgres://localhost/app?host=/tmp",
    "postgres://remote.example/app?sslmode=disable",
  ]) {
    throws(() => validateRuntimeEnv({ ...runtime, DATABASE_URL: url }), {
      message: "Invalid environment variables: DATABASE_URL",
    });
  }
});

test("only numeric loopback database hosts allow plaintext", () => {
  for (const host of ["127.0.0.1", "[::1]"]) {
    equal(databaseSsl(`postgresql://${host}/starter`), false);
  }
  for (const host of ["localhost", "127.0.0.1.example.com", "db.example.com", "192.0.2.1"]) {
    equal(databaseSsl(`postgresql://${host}/starter`), "verify-full");
  }
});

test("the application origin allows local development and requires HTTPS elsewhere", () => {
  for (const url of ["http://127.0.0.1:3100", "http://[::1]:3000", "https://app.example.com"]) {
    equal(validateRuntimeEnv({ ...runtime, BETTER_AUTH_URL: url }).BETTER_AUTH_URL, url);
  }

  for (const url of [
    "invalid",
    "http://app.example.com",
    "https://example.com/path",
    "https://user:pass@example.com",
    "ftp://localhost",
  ]) {
    throws(() => validateRuntimeEnv({ ...runtime, BETTER_AUTH_URL: url }), /BETTER_AUTH_URL/);
  }
});

test("startup errors report all invalid field names without their values", () => {
  const secret = "private-marker";
  throws(
    () => validateRuntimeEnv({ BETTER_AUTH_SECRET: secret, DATABASE_URL: secret }),
    (error) =>
      error instanceof Error &&
      error.message.includes("BETTER_AUTH_SECRET") &&
      error.message.includes("DATABASE_URL") &&
      !error.message.includes(secret),
  );
});
