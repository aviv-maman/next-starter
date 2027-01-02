import { equal, match, ok } from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { cpSync, mkdirSync, mkdtempDisposableSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { test } from "node:test";
import { fileURLToPath, pathToFileURL } from "node:url";
import { projectRoot, testEnvironment } from "../env.ts";

const cli = fileURLToPath(import.meta.resolve("@playwright/test/cli"));

test("editor discovery loads the config without a launcher and finds both browser suites", () => {
  const options = {
    cwd: resolve(projectRoot, ".."),
    encoding: "utf8",
    env: testEnvironment(process.env),
  } as const;
  const config = join(projectRoot, "playwright.config.ts");

  // Like the VS Code test server, load the config without the CLI's --list argument.
  execFileSync(
    process.execPath,
    ["--input-type=module", "-e", `await import("${pathToFileURL(config).href}")`],
    options,
  );

  const output = execFileSync(
    process.execPath,
    [cli, "test", "--config", config, "--list", "--reporter=list"],
    options,
  );
  match(output, /home\.spec\.ts/);
  match(output, /retry\.spec\.ts/);
  const http = output.split("\n").filter((line) => line.includes("headers.http.ts"));
  ok(http.length > 0);
  for (const line of http) match(line, /^\s*\[http\]/);
  equal(new Set(http).size, http.length);
});

test("test discovery respects suite directories despite nested folder names", () => {
  using workspace = mkdtempDisposableSync(".browser-");
  const cwd = join(workspace.path, "errors", "starter");
  for (const file of [
    "package.json",
    "playwright.config.ts",
    "src/i18n/locales.ts",
    "tests/env.ts",
    "tests/browser-setup.ts",
  ]) {
    cpSync(file, join(cwd, file));
  }
  for (const dir of ["e2e/errors", "errors/e2e", "other/e2e"]) {
    const folder = join(cwd, "tests", dir);
    mkdirSync(folder, { recursive: true });
    writeFileSync(
      join(folder, "probe.spec.ts"),
      `import { test } from "@playwright/test"; test("${dir}", () => {});`,
    );
  }

  const list = execFileSync(
    process.execPath,
    [cli, "test", "--list", "--project=chromium", "--reporter=list"],
    { cwd, encoding: "utf8", env: testEnvironment(process.env) },
  );
  match(list, /e2e\/errors/);
  match(list, /errors\/e2e/);
  equal(list.includes("other/e2e"), false);
});
