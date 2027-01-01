import { randomBytes } from "node:crypto";
import { appendFileSync, cpSync } from "node:fs";
import { join, resolve } from "node:path";
import { LOCALES } from "../src/i18n/locales.ts";

export const projectRoot = resolve(import.meta.dirname, "..");
export const unusedDatabase = "postgresql://test@127.0.0.1:1/starter_test";

export const MESSAGE_FILES = LOCALES.flatMap((locale) => [
  `messages/${locale}.json`,
  `messages/${locale}-shared.json`,
]);

// Only pass the host settings needed to run local test processes.
const allowed = new Set([
  "APPDATA",
  "CI",
  "COMSPEC",
  "DISPLAY",
  "HOME",
  "LANG",
  "LOCALAPPDATA",
  "PATH",
  "PATHEXT",
  "PLAYWRIGHT_BROWSERS_PATH",
  "SYSTEMROOT",
  "TEMP",
  "TMP",
  "TMPDIR",
  "USERPROFILE",
  "WINDIR",
  "XDG_CACHE_HOME",
  "XDG_RUNTIME_DIR",
]);

export function browserURL(errors: boolean, source: NodeJS.ProcessEnv = process.env): string {
  // Auth and editor runs share this default. The E2E launcher sets its own port.
  const port = source.E2E_WEB_PORT ?? "3101";
  const offset = errors ? 1 : 0;
  if (!/^[1-9]\d{0,4}$/.test(port) || Number(port) + offset > 65535)
    throw new Error("Invalid E2E_WEB_PORT");

  return `http://127.0.0.1:${Number(port) + offset}`;
}

export function testEnvironment(source: NodeJS.ProcessEnv): NodeJS.ProcessEnv {
  return {
    ...Object.fromEntries(Object.entries(source).filter(([key]) => allowed.has(key.toUpperCase()))),
    NODE_ENV: "production",
  };
}

export type TestProvider = "github" | "google";

export function authEnvironment(
  origin: string,
  database: string,
  providers: readonly TestProvider[] = ["github"],
): Record<string, string> {
  return {
    BETTER_AUTH_SECRET: randomBytes(32).toString("hex"),
    BETTER_AUTH_URL: origin,
    DATABASE_URL: database,
    ...(providers.includes("github") && {
      GITHUB_CLIENT_ID: "synthetic-client",
      GITHUB_CLIENT_SECRET: "synthetic-secret",
    }),
    ...(providers.includes("google") && {
      GOOGLE_CLIENT_ID: "synthetic-google",
      GOOGLE_CLIENT_SECRET: "synthetic-google-secret",
    }),
  };
}

export function prepareBrowserBuild(
  directory: string,
  errors: boolean,
  source: NodeJS.ProcessEnv,
): NodeJS.ProcessEnv {
  for (const path of [
    ...MESSAGE_FILES,
    "next.config.ts",
    "package.json",
    "public/google.svg",
    "src",
    "tsconfig.json",
  ]) {
    cpSync(join(projectRoot, path), join(directory, path), { recursive: true });
  }
  if (errors) {
    const fixtures = join(projectRoot, "tests/errors");
    cpSync(join(fixtures, "page.tsx"), join(directory, "src/app/[locale]/page.tsx"));
    cpSync(join(fixtures, "messages.ts"), join(directory, "src/i18n/test-messages.ts"));
    appendFileSync(
      join(directory, "src/i18n/request.ts"),
      '\nimport { injectFailures } from "./test-messages";\ninjectFailures(MESSAGE_LOADERS);\n',
    );
  }

  return {
    ...testEnvironment(source),
    NEXT_TELEMETRY_DISABLED: "1",
  };
}
