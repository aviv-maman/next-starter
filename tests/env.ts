import { randomBytes } from "node:crypto";
import { cpSync } from "node:fs";
import { join, resolve } from "node:path";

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

export function prepareBrowserBuild(
  directory: string,
  errors: boolean,
  source: NodeJS.ProcessEnv,
): NodeJS.ProcessEnv {
  const port = source.E2E_WEB_PORT ?? "3100";
  if (!/^[1-9]\d{0,4}$/.test(port) || Number(port) > 65535) throw new Error("Invalid E2E_WEB_PORT");

  for (const path of [
    "messages/en.json",
    "next.config.ts",
    "package.json",
    "src",
    "tsconfig.json",
  ]) {
    cpSync(path, join(directory, path), { recursive: true });
  }
  if (errors) {
    for (const file of ["page.tsx", "layout.tsx"]) {
      cpSync(`tests/errors/${file}`, join(directory, "src/app", file));
    }
  }

  return {
    ...Object.fromEntries(Object.entries(source).filter(([key]) => allowed.has(key.toUpperCase()))),
    ADMIN_USER_IDS: "",
    BETTER_AUTH_SECRET: randomBytes(32).toString("hex"),
    BETTER_AUTH_URL: `http://127.0.0.1:${port}`,
    DATABASE_URL: "postgresql://test@127.0.0.1:1/starter_test",
    E2E_APP_DIR: resolve(directory),
    E2E_ERRORS: String(errors),
    E2E_WEB_PORT: port,
    GITHUB_CLIENT_ID: "test-id",
    GITHUB_CLIENT_SECRET: "test-secret",
    NEXT_TELEMETRY_DISABLED: "1",
    NODE_ENV: "production",
    REGISTRATION_MODE: "invitation",
  };
}
