import { type ChildProcess, spawn } from "node:child_process";
import { once } from "node:events";
import { appendFileSync, cpSync, mkdtempDisposableSync, rmSync, writeSync } from "node:fs";
import { resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import type { permissions } from "../src/lib/permissions.ts";
import {
  authEnvironment,
  browserURL,
  prepareBrowserBuild,
  projectRoot,
  type TestProvider,
  unusedDatabase,
} from "./env.ts";

const cli = fileURLToPath(import.meta.resolve("next/dist/bin/next"));

type StartServer = (
  lifetime: AsyncDisposableStack,
  mode: "open" | "invitation" | "closed",
  options?: {
    adminIds?: string[];
    adminPermissions?: Partial<Record<keyof typeof permissions, boolean>>;
    clockLagMs?: number;
    emailOtpEnabled?: boolean;
    smtpPort?: number;
  },
) => Promise<void>;

export type Application = {
  createServer: (database: string, providers?: readonly TestProvider[]) => StartServer;
  directory: string;
};

export async function buildApplication(
  fixture: "app" | "auth" | "errors",
  resources: AsyncDisposableStack,
): Promise<Application> {
  const errors = fixture === "errors";
  const app = resources.use(mkdtempDisposableSync(resolve(projectRoot, ".browser-")));
  const buildEnv = prepareBrowserBuild(app.path, errors, process.env);
  // Exercise the public React hook without adding a test route to the starter.
  if (fixture === "app") {
    cpSync(
      resolve(projectRoot, "tests/e2e/accessibility-page.tsx"),
      resolve(app.path, "src/app/[locale]/test-accessibility/page.tsx"),
    );
  }
  // Only the disposable auth copy can switch policies between servers sharing one build.
  if (fixture === "auth") {
    appendFileSync(
      resolve(app.path, "src/lib/permissions.ts"),
      '\nObject.assign(permissions, JSON.parse(process.env.TEST_ADMIN_PERMISSIONS ?? "{}"));\n',
    );
    // Pause after Better Auth commits consumption, before it checks the guess or looks up the user.
    appendFileSync(
      resolve(app.path, "src/lib/auth.ts"),
      `
import { sql } from "drizzle-orm";
void auth.$context.then(({ internalAdapter }) => {
  const consume = internalAdapter.consumeVerificationValue;
  internalAdapter.consumeVerificationValue = async (identifier) => {
    const value = await consume(identifier);
    if (value && signIn.getStore()?.headers.has("x-test-pause-otp")) {
      await getDb().execute(sql\`select pg_advisory_xact_lock(1581)\`);
    }
    return value;
  };
});
`,
    );
  }
  const url = new URL(browserURL(errors));
  // Start Next directly so disconnect cleanup owns the build process too.
  let child: ChildProcess = spawn(process.execPath, [cli, "build"], {
    cwd: app.path,
    env: buildEnv,
    stdio: "inherit",
  });
  // VS Code can disconnect without running global teardown.
  const onExit = (): void => {
    child.kill("SIGKILL");
    try {
      rmSync(app.path, { force: true, maxRetries: 4, recursive: true });
    } catch (error) {
      // Let the other application's exit handler run even if Windows keeps a file locked.
      writeSync(2, `Could not remove ${app.path}: ${String(error)}\n`);
    }
  };
  process.once("exit", onExit);
  resources.defer(() => {
    process.off("exit", onExit);
  });

  const [code] = await once(child, "close");
  if (code !== 0) throw new Error("Test application build failed");

  function createServer(database: string, providers?: readonly TestProvider[]): StartServer {
    const env = { ...buildEnv, ...authEnvironment(url.origin, database, providers) };
    const oauth = pathToFileURL(resolve(projectRoot, "tests/oauth.ts")).href;

    return async (
      lifetime,
      mode,
      {
        adminIds = [],
        adminPermissions = {},
        clockLagMs = 0,
        emailOtpEnabled = false,
        smtpPort,
      } = {},
    ) => {
      const server = spawn(
        process.execPath,
        ["--import", oauth, cli, "start", "--hostname", url.hostname, "--port", url.port || "80"],
        {
          cwd: app.path,
          env: {
            ...env,
            ADMIN_USER_IDS: adminIds.join(", "),
            EMAIL_OTP_ENABLED: String(emailOtpEnabled),
            ...(smtpPort && {
              EMAIL_FROM: "starter@example.com",
              SMTP_HOST: "127.0.0.1",
              SMTP_PORT: String(smtpPort),
            }),
            REGISTRATION_MODE: mode,
            TEST_ADMIN_PERMISSIONS: JSON.stringify(adminPermissions),
            TEST_CLOCK_LAG_MS: String(clockLagMs),
          },
          stdio: ["ignore", "pipe", "inherit"],
        },
      );
      child = server;
      const closed = once(server, "close");
      lifetime.defer(async () => {
        server.kill();
        const force = setTimeout(() => server.kill("SIGKILL"), 2000);
        try {
          await closed;
        } finally {
          clearTimeout(force);
        }
      });

      // Next prints its local URL after binding. Never reuse a process already on this port.
      const signal = AbortSignal.timeout(30_000);
      await Promise.race([
        once(server.stdout, "data", { signal }),
        closed.then(() => {
          throw new Error("Test server exited before startup");
        }),
      ]);
      server.stdout.resume();
      const response = await fetch(url, { signal });
      await response.body?.cancel();
      if (!response.ok) throw new Error(`Test server returned ${response.status}`);
    };
  }

  return { createServer, directory: app.path };
}

export default async function setup(): Promise<() => Promise<void>> {
  const resources = new AsyncDisposableStack();
  try {
    for (const fixture of ["app", "errors"] as const) {
      const app = await buildApplication(fixture, resources);
      const start = app.createServer(unusedDatabase);
      await start(resources, "closed");
    }

    return () => resources.disposeAsync();
  } catch (error) {
    await resources.disposeAsync();
    throw error;
  }
}
