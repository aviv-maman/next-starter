import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { browserEnvironment } from "../tests/env.ts";

const cli = fileURLToPath(import.meta.resolve("@playwright/test/cli"));
execFileSync(process.execPath, [cli, "test", ...process.argv.slice(2)], {
  env: {
    ...browserEnvironment(process.env),
    E2E_WEB_PORT: process.env.E2E_WEB_PORT ?? "3099",
  },
  stdio: "inherit",
});
