import { deepStrictEqual, equal, throws } from "node:assert/strict";
import { test } from "node:test";
import { readEnv } from "../../src/env.ts";

const valid = {
  BETTER_AUTH_SECRET: "x".repeat(32),
  BETTER_AUTH_URL: "http://localhost:3000",
  DATABASE_URL: "postgresql://app:example@127.0.0.1:5432/starter",
  GITHUB_CLIENT_ID: "example-id",
  GITHUB_CLIENT_SECRET: "example-secret",
  REGISTRATION_MODE: "invitation",
};

test("only the three exact registration modes are accepted", () => {
  for (const mode of ["open", "invitation", "closed"]) {
    equal(readEnv({ ...valid, REGISTRATION_MODE: mode }).REGISTRATION_MODE, mode);
  }

  for (const mode of [undefined, "", " ", "Open", "closed ", "unknown"]) {
    throws(() => readEnv({ ...valid, REGISTRATION_MODE: mode }), /REGISTRATION_MODE/);
  }
});

test("administrator access defaults to nobody and trims the configured IDs", () => {
  deepStrictEqual(readEnv(valid).ADMIN_USER_IDS, []);
  deepStrictEqual(readEnv({ ...valid, ADMIN_USER_IDS: "  " }).ADMIN_USER_IDS, []);
  deepStrictEqual(readEnv({ ...valid, ADMIN_USER_IDS: "a, b, ,c" }).ADMIN_USER_IDS, [
    "a",
    "b",
    "c",
  ]);
});

test("the application receives only its runtime configuration", () => {
  const env = readEnv({ ...valid, MIGRATION_DATABASE_URL: "private", OTHER: "private" });

  deepStrictEqual(env, { ...valid, ADMIN_USER_IDS: [] });
});

test("database URLs need a PostgreSQL host and a database name", () => {
  for (const url of [
    "invalid",
    "https://example.com/starter",
    "postgres:///db",
    "postgres://localhost/",
  ]) {
    throws(() => readEnv({ ...valid, DATABASE_URL: url }), /DATABASE_URL/);
  }
});

test("the application origin allows local development and requires HTTPS elsewhere", () => {
  for (const url of ["http://127.0.0.1:3100", "http://[::1]:3000", "https://app.example.com"]) {
    equal(readEnv({ ...valid, BETTER_AUTH_URL: url }).BETTER_AUTH_URL, url);
  }

  for (const url of [
    "invalid",
    "http://app.example.com",
    "https://example.com/path",
    "https://user:pass@example.com",
    "ftp://localhost",
  ]) {
    throws(() => readEnv({ ...valid, BETTER_AUTH_URL: url }), /BETTER_AUTH_URL/);
  }
});

test("startup errors report all invalid field names without their values", () => {
  throws(
    () =>
      readEnv({
        ...valid,
        BETTER_AUTH_SECRET: "too-short",
        DATABASE_URL: "invalid-private-value",
        GITHUB_CLIENT_ID: " ",
        GITHUB_CLIENT_SECRET: undefined,
      }),
    {
      message:
        "Invalid or missing environment variables: BETTER_AUTH_SECRET, DATABASE_URL, GITHUB_CLIENT_ID, GITHUB_CLIENT_SECRET",
    },
  );
});
