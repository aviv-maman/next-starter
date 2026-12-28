import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { browserEnvironment } from "../tests/env.ts";

const [suite, ...args] = process.argv.slice(2);
const cli = fileURLToPath(import.meta.resolve("@playwright/test/cli"));
execFileSync(process.execPath, [cli, "test", ...args], {
  env: {
    ...browserEnvironment(process.env),
    E2E_SUITE: suite,
    E2E_WEB_PORT: process.env.E2E_WEB_PORT ?? (suite ? "3100" : "3099"),
  },
  stdio: "inherit",
});
