import { equal, match } from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { cpSync, mkdirSync, mkdtempDisposableSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { test } from "node:test";

test("invalid or oversized Biome reports fail and still show terminal diagnostics", () => {
  using repo = mkdtempDisposableSync(".hooks-");
  const script = join(repo.path, "check-biome.ts");
  cpSync("scripts/check-biome.ts", script);
  const bin = join(repo.path, "node_modules/@biomejs/biome/bin");
  mkdirSync(bin, { recursive: true });
  for (const [report, expected] of [
    ['"{"', /Invalid Biome JSON report/],
    ['"{}"', /Invalid Biome JSON report/],
    ['"x".repeat(2 * 1024 * 1024)', /Could not capture the Biome report/],
  ] as const) {
    writeFileSync(
      join(bin, "biome"),
      `process.stdout.write(process.argv.includes("--reporter=json") ? ${report} : "Readable diagnostics");`,
    );
    const result = spawnSync(process.execPath, [script], { encoding: "utf8" });
    equal(result.status, 1);
    match(result.stderr, expected);
    equal(result.stdout, "Readable diagnostics");
  }
});
