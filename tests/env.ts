import { randomBytes } from "node:crypto";
import { cpSync } from "node:fs";
import { join, resolve } from "node:path";

export const projectRoot = resolve(import.meta.dirname, "..");

// Only pass the host settings needed to run Node and the locally installed browsers.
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
  // Keep editor servers on separate ports from the pnpm commands.
  const port = source.E2E_WEB_PORT ?? "3101";
  const offset = errors && !source.E2E_SUITE ? 1 : 0;
  if (!/^[1-9]\d{0,4}$/.test(port) || Number(port) + offset > 65535)
    throw new Error("Invalid E2E_WEB_PORT");

  return `http://127.0.0.1:${Number(port) + offset}`;
}

export function browserEnvironment(source: NodeJS.ProcessEnv): NodeJS.ProcessEnv {
  return {
    ...Object.fromEntries(Object.entries(source).filter(([key]) => allowed.has(key.toUpperCase()))),
    NODE_ENV: "production",
  };
}

export function prepareBrowserBuild(
  directory: string,
  errors: boolean,
  source: NodeJS.ProcessEnv,
): NodeJS.ProcessEnv & { BETTER_AUTH_URL: string } {
  const url = browserURL(errors, source);

  for (const path of [
    "messages/en.json",
    "next.config.ts",
    "package.json",
    "src",
    "tsconfig.json",
  ]) {
    cpSync(join(projectRoot, path), join(directory, path), { recursive: true });
  }
  if (errors) {
    for (const file of ["page.tsx", "layout.tsx"]) {
      cpSync(join(projectRoot, "tests/errors", file), join(directory, "src/app", file));
    }
  }

  return {
    ...browserEnvironment(source),
    ADMIN_USER_IDS: "",
    BETTER_AUTH_SECRET: randomBytes(32).toString("hex"),
    BETTER_AUTH_URL: url,
    DATABASE_URL: "postgresql://test@127.0.0.1:1/starter_test",
    E2E_APP_DIR: resolve(directory),
    GITHUB_CLIENT_ID: "test-id",
    GITHUB_CLIENT_SECRET: "test-secret",
    NEXT_TELEMETRY_DISABLED: "1",
    REGISTRATION_MODE: "invitation",
  };
}
