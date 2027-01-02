import { type ChildProcess, spawn } from "node:child_process";
import { once } from "node:events";
import { existsSync, mkdtempDisposableSync, writeFileSync } from "node:fs";
import { basename, resolve } from "node:path";
import { setTimeout as delay } from "node:timers/promises";
import { fileURLToPath } from "node:url";
import { browserURL, prepareBrowserBuild, projectRoot, testEnvironment } from "./env.ts";

const cli = fileURLToPath(import.meta.resolve("next/dist/bin/next"));

// Each worker slot shares successful builds across browser projects in this run.
export default function setup(): () => void {
  const workspace = mkdtempDisposableSync(resolve(projectRoot, ".browser-"));
  process.env.E2E_BUILD_DIR = workspace.path;
  process.once("exit", workspace.remove);
  return () => {
    process.off("exit", workspace.remove);
    delete process.env.E2E_BUILD_DIR;
    workspace.remove();
  };
}

async function waitForServer(server: ChildProcess, url: URL, marker: string): Promise<void> {
  const stopped = new AbortController();
  server.once("close", () => stopped.abort(new Error(`Test server exited before serving ${url}`)));
  const signal = AbortSignal.any([stopped.signal, AbortSignal.timeout(30_000)]);
  const probe = new URL("/ready.txt", url);
  while (true) {
    signal.throwIfAborted();
    let response: Response;
    try {
      response = await fetch(probe, { redirect: "manual", signal });
    } catch (error) {
      if (!(error instanceof TypeError)) throw error;
      await delay(100, undefined, { signal });
      continue;
    }
    if (response.status !== 200 || (await response.text()) !== marker)
      throw new Error(`Another server is listening at ${url}`);
    return;
  }
}

export async function startApplication(
  errors: boolean,
  parallelIndex: number,
  resources: AsyncDisposableStack,
): Promise<string> {
  const root = process.env.E2E_BUILD_DIR;
  if (!root) throw new Error("Missing Playwright build directory");
  const dir = resolve(root, `${parallelIndex}-${errors ? "errors" : "normal"}`);
  const url = new URL(browserURL(errors, process.env, parallelIndex));
  const marker = basename(root) + basename(dir);
  const ready = resolve(dir, "public/ready.txt");
  let child: ChildProcess | undefined;
  const onExit = (): void => {
    child?.kill("SIGKILL");
  };
  process.once("exit", onExit);
  resources.defer(() => {
    process.off("exit", onExit);
  });

  if (!existsSync(ready)) {
    const env = prepareBrowserBuild(dir, errors, process.env);
    child = spawn(process.execPath, [cli, "build"], { cwd: dir, env, stdio: "inherit" });
    const [code] = await once(child, "close");
    if (code !== 0) throw new Error("Test application build failed");
    // Only this disposable build can answer the readiness probe.
    writeFileSync(ready, marker);
  }

  const server = spawn(
    process.execPath,
    [cli, "start", "--hostname", url.hostname, "--port", url.port || "80"],
    {
      cwd: dir,
      env: testEnvironment(process.env),
      stdio: "inherit",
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

  await waitForServer(server, url, marker);
  return url.origin;
}
