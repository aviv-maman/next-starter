import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const cli = fileURLToPath(import.meta.resolve("@biomejs/biome/bin/biome"));
const args = [
  cli,
  "check",
  "--error-on-warnings",
  "--enforce-assist=true",
  "--diagnostic-level=info",
  ".",
];

// Biome can exit successfully with Info diagnostics. Only an explicit zero passes.
function isClean(): boolean {
  const report = spawnSync(process.execPath, [...args, "--reporter=json"], { encoding: "utf8" });
  if (report.error) {
    process.stderr.write(`Could not capture the Biome report: ${report.error.message}\n`);

    return false;
  }
  if (report.status !== 0) return false;

  try {
    const infos: unknown = JSON.parse(report.stdout)?.summary?.infos;
    if (infos === 0) return true;
    if (typeof infos === "number") {
      process.stderr.write("Biome requires zero Info diagnostics.\n");

      return false;
    }
  } catch {
    // Rerun below so a broken machine-readable report never hides the diagnostics.
  }
  process.stderr.write("Invalid Biome JSON report. Check the reporter format.\n");

  return false;
}

if (!isClean()) {
  const details = spawnSync(process.execPath, args, { stdio: "inherit" });
  if (details.error) throw details.error;
  process.exitCode = 1;
}
