import { defineConfig, devices } from "@playwright/test";

const ci = process.env.CI === "true";
const errors = process.env.E2E_ERRORS === "true";
const cwd = process.env.E2E_APP_DIR;
const webPort = Number(process.env.E2E_WEB_PORT ?? "3100");
const baseURL = `http://127.0.0.1:${webPort}`;
if (!cwd && !process.argv.includes("--list")) {
  throw new Error("Use pnpm test:e2e or pnpm test:errors to build an isolated test application.");
}

export default defineConfig({
  failOnFlakyTests: ci,
  forbidOnly: true,
  outputDir: errors ? "test-results/errors" : "test-results/e2e",

  projects: [
    ...(errors ? [] : [{ name: "http", testMatch: "**/*.http.ts" }]),
    { name: "chromium", use: { browserName: "chromium" } },
    { name: "firefox", use: { browserName: "firefox" } },
    { name: "webkit", use: { browserName: "webkit" } },
    { name: "mobile-chrome", use: { ...devices["Pixel 7"], browserName: "chromium" } },
  ],
  reporter: ci
    ? [
        ["github"],
        [
          "html",
          {
            open: "never",
            outputFolder: errors ? "playwright-report/errors" : "playwright-report/e2e",
          },
        ],
      ]
    : "list",
  retries: ci ? 1 : 0,
  testDir: errors ? "./tests/errors" : "./tests/e2e",
  testMatch: "**/*.spec.ts",
  timeout: 30_000,
  use: {
    actionTimeout: 10_000,
    baseURL,
    colorScheme: "light",
    locale: "en-US",
    navigationTimeout: 15_000,
    screenshot: "only-on-failure",
    timezoneId: "UTC",
    trace: ci ? "on-first-retry" : "off",
    viewport: { height: 720, width: 1280 },
  },
  webServer: {
    command: `node --run start -- --port ${webPort}`,
    ...(cwd && { cwd }),
    reuseExistingServer: false,
    timeout: 120_000,
    url: baseURL,
  },
  workers: 1,
});
