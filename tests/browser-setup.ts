import { type ChildProcess, execFileSync, spawn } from "node:child_process";
import { once } from "node:events";
import { mkdtempDisposableSync, rmSync, writeSync } from "node:fs";
import { resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import type { Page } from "@playwright/test";
import { authEnvironment, browserURL, prepareBrowserBuild, projectRoot } from "./env.ts";

const cli = fileURLToPath(import.meta.resolve("next/dist/bin/next"));

type StartServer = (
  lifetime: AsyncDisposableStack,
  mode: "open" | "invitation" | "closed",
  options?: { adminIds?: string[]; clockLagMs?: number },
) => Promise<void>;

export async function buildApplication(
  errors: boolean,
  resources: AsyncDisposableStack,
  database = "postgresql://test@127.0.0.1:1/starter_test",
): Promise<StartServer> {
  const app = resources.use(mkdtempDisposableSync(resolve(projectRoot, ".browser-")));
  const buildEnv = prepareBrowserBuild(app.path, errors, process.env);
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
  // Builds must work without credentials.
  const env = { ...buildEnv, ...authEnvironment(url.origin, database) };
  if (!errors) {
    execFileSync(process.execPath, ["--test", "tests/startup.test.ts"], {
      cwd: projectRoot,
      env,
      stdio: "inherit",
    });
  }

  return async (lifetime, mode, { adminIds = [], clockLagMs = 0 } = {}) => {
    const github = pathToFileURL(resolve(projectRoot, "tests/github.ts")).href;
    const server = spawn(
      process.execPath,
      ["--import", github, cli, "start", "--hostname", url.hostname, "--port", url.port || "80"],
      {
        cwd: app.path,
        env: {
          ...env,
          ADMIN_USER_IDS: adminIds.join(", "),
          REGISTRATION_MODE: mode,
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

export async function signInDirectly(page: Page, code: "alex" | "sam"): Promise<void> {
  const response = await page.request.post("/api/auth/sign-in/social", {
    data: { callbackURL: "/account", provider: "github", requestSignUp: true },
    headers: { origin: browserURL(false) },
  });
  if (response.status() !== 200) throw new Error(`Sign-in returned ${response.status()}`);
  const state = new URL((await response.json()).url).searchParams.get("state");
  if (!state) throw new Error("Missing OAuth state");
  await page.goto(`/api/auth/callback/github?${new URLSearchParams({ code, state })}`);
}

export default async function setup(): Promise<() => Promise<void>> {
  const resources = new AsyncDisposableStack();
  try {
    for (const errors of [false, true]) {
      const start = await buildApplication(errors, resources);
      await start(resources, "closed");
    }

    return () => resources.disposeAsync();
  } catch (error) {
    await resources.disposeAsync();
    throw error;
  }
}
