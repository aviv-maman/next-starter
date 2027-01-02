import { test as base } from "@playwright/test";
import { startApplication } from "./browser-setup.ts";

export const test = base.extend<Record<never, never>, { appURL: string; injectFailures: boolean }>({
  appURL: [
    async ({ injectFailures }, use, { parallelIndex }) => {
      await using resources = new AsyncDisposableStack();
      const url = await startApplication(injectFailures, parallelIndex, resources);
      await use(url);
    },
    { scope: "worker", timeout: 120_000 },
  ],
  baseURL: async ({ appURL }, use) => {
    await use(appURL);
  },
  injectFailures: [false, { option: true, scope: "worker" }],
});
