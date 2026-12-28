import { execFileSync, spawnSync } from "node:child_process";
import { chmodSync } from "node:fs";

const current = spawnSync("git", ["config", "--get", "core.hooksPath"], { encoding: "utf8" });
if (current.status !== 1 && current.stdout.trim() !== ".githooks") {
  process.stderr.write("Check your existing Git hooks path before replacing it. See README.md.\n");
  process.exitCode = 1;
} else {
  for (const name of ["pre-commit", "commit-msg", "pre-push", "post-checkout", "post-merge"]) {
    chmodSync(`.githooks/${name}`, 0o755);
  }
  execFileSync("git", ["config", "--local", "core.hooksPath", ".githooks"]);
}
