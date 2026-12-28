import { execFileSync, spawnSync } from "node:child_process";
import { chmodSync } from "node:fs";

const current = spawnSync("git", ["config", "--get", "core.hooksPath"], { encoding: "utf8" });
if (current.status !== 1 && current.stdout.trim() !== ".githooks") {
  process.stderr.write(
    "Git hooks were left unchanged. Run git config --show-origin --get core.hooksPath to see the current setting.\n",
  );
  process.exitCode = 1;
} else {
  for (const name of ["pre-commit", "commit-msg", "pre-push"]) {
    chmodSync(`.githooks/${name}`, 0o755);
  }
  execFileSync("git", ["config", "--local", "core.hooksPath", ".githooks"]);
}
