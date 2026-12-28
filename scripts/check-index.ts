import { execFileSync, spawnSync } from "node:child_process";
import { mkdtempDisposableSync } from "node:fs";

// Biome --staged reads working copies. Export the index so partial commits use
// the staged source, configuration and scripts without touching the working tree.
using snapshot = mkdtempDisposableSync(".staged-");
execFileSync("git", ["checkout-index", "--all", `--prefix=${snapshot.path}/`]);

const result = spawnSync("node --run lint && node --run typecheck", {
  cwd: snapshot.path,
  shell: true,
  stdio: "inherit",
});

if (result.error) throw result.error;
process.exitCode = result.status ?? 1;
