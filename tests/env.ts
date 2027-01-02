import { appendFileSync, cpSync } from "node:fs";
import { join, resolve } from "node:path";
import { LOCALES } from "../src/i18n/locales.ts";

export const projectRoot = resolve(import.meta.dirname, "..");

export const MESSAGE_FILES = LOCALES.flatMap((locale) => [
  `messages/${locale}.json`,
  `messages/${locale}-shared.json`,
]);

// Only pass the host settings needed to run local test processes.
const ALLOWED_ENV_VARS: ReadonlySet<string> = new Set([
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

export function browserURL(
  errors: boolean,
  source: NodeJS.ProcessEnv = process.env,
  parallelIndex = 0,
): string {
  const port = source.E2E_WEB_PORT ?? "3101";
  const offset = 2 * parallelIndex + Number(errors);
  if (!/^[1-9]\d{0,4}$/.test(port) || Number(port) + offset > 65535)
    throw new Error("Invalid E2E_WEB_PORT");

  return `http://127.0.0.1:${Number(port) + offset}`;
}

export function testEnvironment(source: NodeJS.ProcessEnv): NodeJS.ProcessEnv {
  return {
    ...Object.fromEntries(
      Object.entries(source).filter(([key]) => ALLOWED_ENV_VARS.has(key.toUpperCase())),
    ),
    NEXT_TELEMETRY_DISABLED: "1",
    NODE_ENV: "production",
  };
}

export function prepareBrowserBuild(
  directory: string,
  errors: boolean,
  source: NodeJS.ProcessEnv,
): NodeJS.ProcessEnv {
  for (const path of [...MESSAGE_FILES, "next.config.ts", "package.json", "src", "tsconfig.json"]) {
    cpSync(join(projectRoot, path), join(directory, path), { recursive: true });
  }
  cpSync(
    join(projectRoot, "src/features/accessibility/cursor.svg"),
    join(directory, "public/cursor.svg"),
  );
  if (errors) {
    const fixtures = join(projectRoot, "tests/errors");
    cpSync(join(fixtures, "page.tsx"), join(directory, "src/app/[locale]/page.tsx"));
    cpSync(join(fixtures, "page.tsx"), join(directory, "src/app/[locale]/test-recovery/page.tsx"));
    cpSync(join(fixtures, "messages.ts"), join(directory, "src/i18n/test-messages.ts"));
    appendFileSync(
      join(directory, "src/i18n/request.ts"),
      '\nimport { injectFailures } from "./test-messages";\ninjectFailures(MESSAGE_LOADERS);\n',
    );
  } else {
    cpSync(
      join(projectRoot, "tests/e2e/accessibility-page.tsx"),
      join(directory, "src/app/[locale]/test-accessibility/page.tsx"),
    );
  }

  return testEnvironment(source);
}
