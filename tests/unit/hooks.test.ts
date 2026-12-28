import { equal, match, notEqual } from "node:assert/strict";
import { execFileSync, spawnSync } from "node:child_process";
import {
  appendFileSync,
  cpSync,
  mkdtempDisposableSync,
  readFileSync,
  writeFileSync,
} from "node:fs";
import { join, resolve } from "node:path";
import { test } from "node:test";

type Fixture = Readonly<{
  cwd: string;
  env: NodeJS.ProcessEnv;
  encoding: "utf8";
}>;

function initFixture(cwd: string, branch: string): Fixture {
  // Git exports its repository location and config overrides to child processes.
  const env = { ...process.env };
  for (const key of Object.keys(env)) {
    if (/^GIT_/i.test(key)) delete env[key];
  }
  env.GIT_CONFIG_NOSYSTEM = "1";
  env.GIT_CONFIG_GLOBAL = resolve(cwd, ".git", "fixture-global.config");
  const options = { cwd, encoding: "utf8", env } as const;
  execFileSync("git", ["init", "-q", `--initial-branch=${branch}`], options);
  writeFileSync(env.GIT_CONFIG_GLOBAL, "[user]\n  name = Test\n  email = test@example.invalid\n");
  cpSync(".githooks", join(cwd, ".githooks"), { recursive: true });
  cpSync("scripts/install-hooks.ts", join(cwd, "scripts/install-hooks.ts"));

  return options;
}

test("hooks check the index, including Info diagnostics, without changing local edits", () => {
  using repo = mkdtempDisposableSync(".hooks-");
  const options = initFixture(repo.path, "feat/example");
  const { cwd } = options;
  const git = (...args: string[]): string => execFileSync("git", args, options);
  for (const file of [
    ".gitattributes",
    ".gitignore",
    ".markdownlint-cli2.jsonc",
    "biome.json",
    "cspell.config.jsonc",
    "messages/en.json",
    "next.config.ts",
    "package.json",
    "src/app/layout.tsx",
    "src/app/providers.tsx",
    "src/env.ts",
    "src/i18n/request.ts",
    "src/next-routes.d.ts",
    "README.md",
    "scripts/check-biome.ts",
    "scripts/check-index.ts",
    "tests/env.ts",
    "tsconfig.json",
  ]) {
    cpSync(file, join(cwd, file), { recursive: true });
  }
  execFileSync(process.execPath, ["scripts/install-hooks.ts"], options);
  const file = "src/app/page.tsx";
  const valid = 'export default function HomePage(): string {\n  return "Home";\n}\n';
  const info = 'const label = "name";\nexport const title = "First " + label;\n';
  const page = join(cwd, file);
  cpSync("src/app/page.tsx", page);
  writeFileSync(page, valid);
  git("add", ".");
  writeFileSync(page, info);
  git("hook", "run", "pre-commit");
  equal(git("show", `:${file}`), valid);
  equal(readFileSync(page, "utf8"), info);

  git("add", file);
  writeFileSync(page, valid);
  // Neither disabling the rule nor replacing the script outside the index can hide a staged issue.
  const manifest = join(cwd, "package.json");
  const config = join(cwd, "biome.json");
  const stagedManifest = git("show", ":package.json");
  const stagedConfig = git("show", ":biome.json");
  const bypass = stagedManifest.replace("node scripts/check-biome.ts", "node --version");
  notEqual(bypass, stagedManifest);
  writeFileSync(manifest, bypass);
  writeFileSync(config, '{"linter":{"enabled":false}}');
  const rejected = spawnSync("git", ["hook", "run", "pre-commit"], options);
  notEqual(rejected.status, 0);
  match(rejected.stdout + rejected.stderr, /useTemplate/);
  match(rejected.stdout + rejected.stderr, /zero Info diagnostics/);
  equal(git("show", `:${file}`), info);
  equal(readFileSync(page, "utf8"), valid);
  git("add", file);

  equal(readFileSync(manifest, "utf8"), bypass);
  equal(git("show", ":package.json"), stagedManifest);
  equal(git("show", ":biome.json"), stagedConfig);
  writeFileSync(manifest, stagedManifest);
  writeFileSync(config, stagedConfig);

  const readme = join(cwd, "README.md");
  for (const [invalid, expected] of [
    ["#Missing space\n", /MD018/],
    // cspell:ignore Qzxwvvzz
    ["# Qzxwvvzz\n", /Unknown word/],
  ] as const) {
    writeFileSync(readme, invalid);
    git("add", "README.md");
    writeFileSync(readme, "# Valid heading\n");
    const result = spawnSync("git", ["hook", "run", "pre-commit"], options);
    notEqual(result.status, 0);
    match(result.stdout + result.stderr, expected);
    equal(git("show", ":README.md"), invalid);
  }
});

test("Git hooks validate commit subjects and protect main without contacting a remote", () => {
  using repo = mkdtempDisposableSync(".hooks-");
  const options = initFixture(repo.path, "main");
  const { cwd } = options;
  cpSync("scripts/check-subject.ts", join(cwd, "scripts/check-subject.ts"));
  execFileSync(process.execPath, ["scripts/install-hooks.ts"], options);
  const run = (...args: string[]) => spawnSync("git", ["hook", "run", ...args], options);
  match(run("pre-commit").stderr, /Create a branch/);
  const message = join(cwd, "message");
  writeFileSync(message, "fix(web): Restore keyboard focus\n");
  equal(run("commit-msg", "--", "message").status, 0);
  writeFileSync(message, "no scope\n");
  match(run("commit-msg", "--", "message").stderr, /type\(scope\)/);
  const input = join(cwd, "refs");
  writeFileSync(input, "HEAD abc refs/heads/feature abc\n");
  equal(run("--to-stdin=refs", "pre-push").status, 0);
  writeFileSync(input, "HEAD abc refs/heads/main abc\n");
  match(run("--to-stdin=refs", "pre-push").stderr, /updating main/);
});

test("checkout and merge reminders report changes without modifying the checkout", () => {
  using repo = mkdtempDisposableSync(".hooks-");
  const options = initFixture(repo.path, "main");
  const { cwd } = options;
  const git = (...args: string[]): string => execFileSync("git", args, options);
  execFileSync(process.execPath, ["scripts/install-hooks.ts"], options);
  cpSync(".gitattributes", join(cwd, ".gitattributes"));
  git("commit", "--no-verify", "--allow-empty", "-qm", "Fixture base");
  const before = git("rev-parse", "HEAD").trim();
  for (const path of [".env.example", "skills-lock.json", "pnpm-lock.yaml"]) {
    writeFileSync(join(cwd, path), "{}\n");
    git("add", path);
  }
  git("commit", "--no-verify", "-qm", "Fixture updates");
  git("update-ref", "ORIG_HEAD", before);
  const status = git("status", "--porcelain");
  const run = (hook: string, ...args: string[]): string => {
    const result = spawnSync("git", ["hook", "run", hook, "--", ...args], options);
    equal(result.status, 0);

    return result.stdout + result.stderr;
  };
  equal(run("post-checkout", before, "HEAD", "0"), "");
  for (const output of [run("post-checkout", before, "HEAD", "1"), run("post-merge", "0")]) {
    match(output, /\.env\.example/);
    match(output, /skills\.md/);
    match(output, /frozen-lockfile/);
  }
  equal(git("status", "--porcelain"), status);
});

test("the installer preserves a conflicting global hooks path without a local override", () => {
  using repo = mkdtempDisposableSync(".hooks-");
  const options = initFixture(repo.path, "main");
  const git = (...args: string[]): string => execFileSync("git", args, options);
  const config = join(repo.path, ".git", "fixture-global.config");
  appendFileSync(config, "[core]\n  hooksPath = custom-hooks\n");
  const original = readFileSync(config, "utf8");
  const before = git("config", "--show-origin", "--get", "core.hooksPath");

  const result = spawnSync(process.execPath, ["scripts/install-hooks.ts"], options);
  equal(result.status, 1);
  match(result.stderr, /existing Git hooks path/);
  equal(readFileSync(config, "utf8"), original);
  equal(git("config", "--get", "core.hooksPath").trim(), "custom-hooks");
  equal(git("config", "--show-origin", "--get", "core.hooksPath"), before);
  equal(spawnSync("git", ["config", "--local", "--get", "core.hooksPath"], options).status, 1);
});
