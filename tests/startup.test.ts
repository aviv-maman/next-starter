import { equal, ok } from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { test } from "node:test";
import { fileURLToPath } from "node:url";

test("invalid registration configuration stops the production server", () => {
  const cwd = process.env.E2E_APP_DIR;
  ok(cwd);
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
      cwd,
      encoding: "utf8",
      env: { ...process.env, DATABASE_URL: undefined, REGISTRATION_MODE: "invalid-mode-sentinel" },
      timeout: 10000,
    },
  );

  equal(result.status, 1);
  ok(result.stderr.includes("REGISTRATION_MODE"));
  ok(!result.stderr.includes("invalid-mode-sentinel"));
});
