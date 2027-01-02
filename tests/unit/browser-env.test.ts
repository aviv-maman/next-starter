import { equal, ok } from "node:assert/strict";
import { cpSync, existsSync, mkdtempDisposableSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { test } from "node:test";
import { pathToFileURL } from "node:url";
import { MESSAGE_FILES } from "../env.ts";

test("both test builds exclude local files and shell credentials", async () => {
  using project = mkdtempDisposableSync(".browser-");
  const marker = "synthetic-local-setting";
  for (const path of [
    "src",
    ...MESSAGE_FILES,
    "next.config.ts",
    "package.json",
    "tsconfig.json",
    "tests/env.ts",
    "tests/e2e/accessibility-page.tsx",
    "tests/errors",
  ]) {
    cpSync(path, join(project.path, path), { recursive: true });
  }
  writeFileSync(join(project.path, "messages/en.json"), "{}");
  const files = [".env", ".env.local", ".env.production", ".env.production.local"];
  for (const file of files) {
    writeFileSync(join(project.path, file), `NEXT_PUBLIC_MARKER=${marker}\n`);
  }

  // Resolve inputs from the fixture's module even when launched elsewhere.
  const { prepareBrowserBuild }: typeof import("../env.ts") = await import(
    pathToFileURL(join(project.path, "tests/env.ts")).href
  );
  for (const errors of [false, true]) {
    using app = mkdtempDisposableSync(".browser-");
    const env = prepareBrowserBuild(app.path, errors, {
      NEXT_PUBLIC_MARKER: marker,
      NODE_ENV: "development",
      PRIVATE_MARKER: marker,
    });
    equal(readFileSync(join(app.path, "messages/en.json"), "utf8"), "{}");
    for (const file of files) equal(existsSync(join(app.path, file)), false);
    ok(!Object.values(env).includes(marker));
    equal(env.NODE_ENV, "production");
    equal(env.NEXT_TELEMETRY_DISABLED, "1");
    equal(existsSync(join(app.path, "src/app/[locale]/test-accessibility/page.tsx")), !errors);
  }
});
