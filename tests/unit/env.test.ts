import { deepStrictEqual, equal, throws } from "node:assert/strict";
import { test } from "node:test";
import {
  PHASE_DEVELOPMENT_SERVER,
  PHASE_PRODUCTION_BUILD,
  PHASE_PRODUCTION_SERVER,
} from "next/constants.js";
import nextConfig from "../../next.config.ts";
import { validateRuntimeEnv } from "../../src/env.ts";

test("the starter accepts empty settings and checks each supplied field independently", () => {
  validateRuntimeEnv({});
  validateRuntimeEnv({ DATABASE_URL: "postgresql://localhost/starter" });
  throws(() => validateRuntimeEnv({ BETTER_AUTH_SECRET: "" }), /BETTER_AUTH_SECRET/);

  for (const mode of ["open", "invitation", "closed"]) {
    equal(validateRuntimeEnv({ REGISTRATION_MODE: mode }).REGISTRATION_MODE, mode);
  }

  for (const mode of ["", " ", "Open", "closed ", "unknown"]) {
    throws(() => validateRuntimeEnv({ REGISTRATION_MODE: mode }), /REGISTRATION_MODE/);
  }
});

test("only server phases enforce runtime settings", () => {
  const original = process.env.REGISTRATION_MODE;
  try {
    process.env.REGISTRATION_MODE = "invalid";
    nextConfig(PHASE_PRODUCTION_BUILD);
    throws(() => nextConfig(PHASE_DEVELOPMENT_SERVER), /REGISTRATION_MODE/);
    throws(() => nextConfig(PHASE_PRODUCTION_SERVER), /REGISTRATION_MODE/);
  } finally {
    if (original === undefined) delete process.env.REGISTRATION_MODE;
    else process.env.REGISTRATION_MODE = original;
  }
});

test("administrator access defaults to nobody and trims the configured IDs", () => {
  deepStrictEqual(validateRuntimeEnv({}).ADMIN_USER_IDS, []);
  deepStrictEqual(validateRuntimeEnv({ ADMIN_USER_IDS: "  " }).ADMIN_USER_IDS, []);
  deepStrictEqual(validateRuntimeEnv({ ADMIN_USER_IDS: "a, b, ,c" }).ADMIN_USER_IDS, [
    "a",
    "b",
    "c",
  ]);
});

test("database URLs need a PostgreSQL host and a database name", () => {
  for (const url of [
    "invalid",
    "https://example.com/starter",
    "postgres:///db",
    "postgres://localhost/",
  ]) {
    throws(() => validateRuntimeEnv({ DATABASE_URL: url }), /DATABASE_URL/);
  }
});

test("the application origin allows local development and requires HTTPS elsewhere", () => {
  for (const url of ["http://127.0.0.1:3100", "http://[::1]:3000", "https://app.example.com"]) {
    equal(validateRuntimeEnv({ BETTER_AUTH_URL: url }).BETTER_AUTH_URL, url);
  }

  for (const url of [
    "invalid",
    "http://app.example.com",
    "https://example.com/path",
    "https://user:pass@example.com",
    "ftp://localhost",
  ]) {
    throws(() => validateRuntimeEnv({ BETTER_AUTH_URL: url }), /BETTER_AUTH_URL/);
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
