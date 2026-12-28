import { equal, match } from "node:assert/strict";
import { execFileSync, type SpawnSyncReturns, spawnSync } from "node:child_process";
import { cpSync, mkdtempDisposableSync, readFileSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { test } from "node:test";

test("staged checks respect partial edits and the installer preserves custom hooks", () => {
  using repo = mkdtempDisposableSync(".hooks-");
  const cwd = resolve(repo.path);
  const env = { ...process.env };
  for (const key of Object.keys(env)) if (/^GIT_/i.test(key)) delete env[key];
  env.GIT_CONFIG_NOSYSTEM = "1";
  env.GIT_CONFIG_GLOBAL = join(cwd, ".git", "global.config");
  const options = { cwd, encoding: "utf8", env } as const;
  const git = (...args: string[]): string => execFileSync("git", args, options);
  git("init", "-q");
  git("config", "--global", "core.hooksPath", "custom");
  cpSync("scripts/install-hooks.ts", join(cwd, "scripts/install-hooks.ts"));
  const install = spawnSync(process.execPath, ["scripts/install-hooks.ts"], options);
  equal(install.status, 1);
  equal(git("config", "--get", "core.hooksPath").trim(), "custom");

  for (const path of [
    ".gitignore",
    "scripts/check-index.ts",
    "scripts/check-biome.ts",
    "biome.json",
  ]) {
    cpSync(path, join(cwd, path));
  }
  writeFileSync(
    join(cwd, "package.json"),
    `{
  "type": "module",
  "scripts": {
    "lint": "node scripts/check-biome.ts",
    "typecheck": "node --version"
  }
}
`,
  );
  const file = join(cwd, "example.ts");
  const clean = "export const value = 1;\n";
  const info = 'const label = "name";\nexport const title = "First " + label;\n';
  writeFileSync(file, clean);
  git("add", "example.ts", "scripts", ".gitignore", "biome.json", "package.json");
  writeFileSync(file, info);
  const check = (): SpawnSyncReturns<string> =>
    spawnSync(process.execPath, ["scripts/check-index.ts"], options);
  const accepted = check();
  equal(accepted.status, 0, accepted.stdout + accepted.stderr);
  equal(git("show", ":example.ts"), clean);
  equal(readFileSync(file, "utf8"), info);

  git("add", "example.ts");
  writeFileSync(file, clean);
  const rejected = check();
  equal(rejected.status, 1);
  match(rejected.stderr, /zero Info/);
  equal(git("show", ":example.ts"), info);
  equal(readFileSync(file, "utf8"), clean);
});
