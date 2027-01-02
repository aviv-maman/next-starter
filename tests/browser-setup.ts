import { spawn } from "node:child_process";
import { once } from "node:events";
import { cpSync, mkdtempDisposableSync, rmSync, writeSync } from "node:fs";
import { resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { browserURL, prepareBrowserBuild, projectRoot } from "./env.ts";

const cli = fileURLToPath(import.meta.resolve("next/dist/bin/next"));

async function startApplication(errors: boolean, resources: AsyncDisposableStack): Promise<void> {
  const app = resources.use(mkdtempDisposableSync(resolve(projectRoot, ".browser-")));
  const buildEnv = prepareBrowserBuild(app.path, errors, process.env);
  // Exercise the public React hook without adding a test route to the starter.
  if (!errors) {
    cpSync(
      resolve(projectRoot, "tests/e2e/accessibility-page.tsx"),
      resolve(app.path, "src/app/[locale]/test-accessibility/page.tsx"),
    );
  }
  const url = new URL(browserURL(errors));
  // Start Next directly so disconnect cleanup owns the build process too.
  const build = spawn(process.execPath, [cli, "build"], {
    cwd: app.path,
    env: buildEnv,
    stdio: "inherit",
  });
  let child = build;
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

  const [code] = await once(build, "close");
  if (code !== 0) throw new Error("Test application build failed");

  const server = spawn(
    process.execPath,
    [cli, "start", "--hostname", url.hostname, "--port", url.port || "80"],
    {
      cwd: app.path,
      env: buildEnv,
      stdio: ["ignore", "pipe", "inherit"],
    },
  );
  child = server;
  const closed = once(server, "close");
  resources.defer(async () => {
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
}

export default async function setup(): Promise<() => Promise<void>> {
  const resources = new AsyncDisposableStack();
  try {
    await startApplication(false, resources);
    await startApplication(true, resources);

    return () => resources.disposeAsync();
  } catch (error) {
    await resources.disposeAsync();
    throw error;
  }
}
