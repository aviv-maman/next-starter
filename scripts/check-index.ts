import { execFileSync, spawnSync } from "node:child_process";
import { mkdtempDisposableSync } from "node:fs";

// Biome --staged reads working copies. Export the index so partial commits use
// the staged source, configuration and scripts without touching the working tree.
using snapshot = mkdtempDisposableSync(".staged-");
execFileSync("git", ["checkout-index", "--all", `--prefix=${snapshot.path}/`]);

for (const script of ["lint", "typecheck"]) {
  const result = spawnSync(process.execPath, ["--run", script], {
    cwd: snapshot.path,
    stdio: "inherit",
  });
  if (result.error) throw result.error;
  if (result.status !== 0) {
    process.exitCode = result.status ?? 1;
    break;
  }
}
