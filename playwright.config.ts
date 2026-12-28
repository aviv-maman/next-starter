import { defineConfig, devices } from "@playwright/test";
import { browserURL } from "./tests/env.ts";

const root = RegExp.escape(import.meta.dirname.replaceAll("\\", "/"));
const ci = process.env.CI === "true";
const suite = process.env.E2E_SUITE;
if (suite !== undefined && suite !== "e2e" && suite !== "errors")
  throw new Error("Invalid E2E_SUITE");
const errors = suite === "errors";

export default defineConfig({
  failOnFlakyTests: ci,
  forbidOnly: true,
  globalSetup: "./tests/browser-setup.ts",
  outputDir: `test-results/${suite ?? "browser"}`,

  projects: [
    { name: "chromium", use: { browserName: "chromium" } },
    { name: "firefox", use: { browserName: "firefox" } },
    { name: "webkit", use: { browserName: "webkit" } },
    { name: "mobile-chrome", use: { ...devices["Pixel 7"], browserName: "chromium" } },
    ...(errors ? [] : [{ name: "http", testDir: "./tests/e2e", testMatch: "**/*.http.ts" }]),
  ],
  reporter: ci
    ? [
        ["github"],
        [
          "html",
          {
            open: "never",
            outputFolder: `playwright-report/${suite ?? "browser"}`,
          },
        ],
      ]
    : "list",
  retries: ci ? 1 : 0,
  testDir: suite ? `./tests/${suite}` : "./tests",
  testMatch: suite ? "**/*.spec.ts" : new RegExp(`^${root}/tests/(e2e|errors)/.*\\.spec\\.ts$`),
  timeout: 30_000,
  use: {
    actionTimeout: 10_000,
    baseURL: browserURL(false),
    colorScheme: "light",
    locale: "en-US",
    navigationTimeout: 15_000,
    screenshot: "only-on-failure",
    timezoneId: "UTC",
    trace: ci ? "on-first-retry" : "off",
    viewport: { height: 720, width: 1280 },
  },
  workers: 1,
});
