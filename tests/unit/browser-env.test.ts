import { equal, ok } from "node:assert/strict";
import { cpSync, existsSync, mkdtempDisposableSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { test } from "node:test";
import { pathToFileURL } from "node:url";

test("both test builds exclude local files and shell credentials and use distinct secrets", async () => {
  using project = mkdtempDisposableSync(".browser-");
  const marker = "synthetic-local-setting";
  for (const path of [
    "src",
    "messages/en.json",
    "next.config.ts",
    "package.json",
    "tsconfig.json",
    "tests/env.ts",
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
  const secrets = new Set<string>();
  for (const errors of [false, true]) {
    using app = mkdtempDisposableSync(".browser-");
    const env = prepareBrowserBuild(app.path, errors, {
      BETTER_AUTH_SECRET: marker,
      DATABASE_URL: marker,
      GITHUB_CLIENT_SECRET: marker,
      MIGRATION_DATABASE_URL: marker,
      NEXT_PUBLIC_MARKER: marker,
      NODE_ENV: "development",
    });
    equal(readFileSync(join(app.path, "messages/en.json"), "utf8"), "{}");
    for (const file of files) equal(existsSync(join(app.path, file)), false);
    ok(!Object.values(env).includes(marker));
    ok(!("MIGRATION_DATABASE_URL" in env));
    equal(env.NODE_ENV, "production");
    ok(env.BETTER_AUTH_SECRET && env.BETTER_AUTH_SECRET.length >= 32);
    secrets.add(env.BETTER_AUTH_SECRET);
  }
  equal(secrets.size, 2);
});
