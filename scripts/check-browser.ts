import { execFileSync } from "node:child_process";
import { mkdtempDisposableSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { prepareBrowserBuild } from "../tests/env.ts";

const errors = process.argv[2] === "--errors";
using app = mkdtempDisposableSync(".browser-");
const env = prepareBrowserBuild(app.path, errors, process.env);
const options = { env, stdio: "inherit" } as const;

execFileSync(process.execPath, ["--run", "build"], { ...options, cwd: app.path });
if (!errors) {
  execFileSync(process.execPath, ["--test", "tests/startup.test.ts"], options);
}
const cli = fileURLToPath(import.meta.resolve("@playwright/test/cli"));
execFileSync(process.execPath, [cli, "test", ...process.argv.slice(errors ? 3 : 2)], options);
