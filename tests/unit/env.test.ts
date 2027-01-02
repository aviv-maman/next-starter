import { deepStrictEqual, equal, throws } from "node:assert/strict";
import { test } from "node:test";
import {
  PHASE_DEVELOPMENT_SERVER,
  PHASE_PRODUCTION_BUILD,
  PHASE_PRODUCTION_SERVER,
} from "next/constants.js";
import getNextConfig from "../../next.config.ts";
import { validateRuntimeEnv } from "../../src/env.ts";

test("the public starter needs no settings and returns only declared fields", () => {
  deepStrictEqual(validateRuntimeEnv({}, "development"), {});
  deepStrictEqual(validateRuntimeEnv({ OTHER: "ignored" }, "production"), {});
  const origin = "https://app.example.com:8443";
  equal(validateRuntimeEnv({ APP_ORIGIN: origin }, "production").APP_ORIGIN, origin);
});

test("only development allows HTTP on local hosts", () => {
  for (const host of ["localhost", "127.0.0.1", "[::1]"]) {
    const env = { APP_ORIGIN: `http://${host}:3000` };
    deepStrictEqual(validateRuntimeEnv(env, "development"), env);
    throws(() => validateRuntimeEnv(env, "production"), /APP_ORIGIN/);
  }
});

test("invalid origins report the variable name without its value", () => {
  for (const origin of [
    "",
    "invalid",
    "http://app.example.com",
    "http://localhost.example.com",
    "https://app.example.com/",
    "https://app.example.com:0",
    "https://app.example.com/path",
    "https://app.example.com?code=private",
    "https://app.example.com#section",
    "https://user:private@app.example.com",
    "ftp://localhost",
  ]) {
    throws(() => validateRuntimeEnv({ APP_ORIGIN: origin }, "development"), {
      message: "Invalid environment variables: APP_ORIGIN",
    });
  }
});

test("server startup validates the origin independently of the build", (t) => {
  const env = { ...process.env, APP_ORIGIN: "invalid" };
  t.mock.property(process, "env", env);
  getNextConfig(PHASE_PRODUCTION_BUILD);
  throws(() => getNextConfig(PHASE_DEVELOPMENT_SERVER), /APP_ORIGIN/);
  throws(() => getNextConfig(PHASE_PRODUCTION_SERVER), /APP_ORIGIN/);

  env.APP_ORIGIN = "http://127.0.0.1:3000";
  getNextConfig(PHASE_DEVELOPMENT_SERVER);
  throws(() => getNextConfig(PHASE_PRODUCTION_SERVER), /APP_ORIGIN/);
});
