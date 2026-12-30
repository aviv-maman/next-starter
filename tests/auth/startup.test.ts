import { equal, ok } from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { test } from "node:test";
import { fileURLToPath } from "node:url";
import { authEnvironment, browserURL, testEnvironment, unusedDatabase } from "../env.ts";
import { application } from "./setup.ts";

test("invalid registration configuration stops the production server", () => {
  const result = spawnSync(
    process.execPath,
    [
      fileURLToPath(import.meta.resolve("next/dist/bin/next")),
      "start",
      "--hostname",
      "127.0.0.1",
      "--port",
      "0",
    ],
    {
      cwd: application().directory,
      encoding: "utf8",
      env: {
        ...testEnvironment(process.env),
        ...authEnvironment(browserURL(false), unusedDatabase),
        NEXT_TELEMETRY_DISABLED: "1",
        REGISTRATION_MODE: "invalid-mode-sentinel",
      },
      timeout: 10000,
    },
  );

  equal(result.status, 1);
  ok(result.stderr.includes("REGISTRATION_MODE"));
  ok(!result.stderr.includes("invalid-mode-sentinel"));
});
