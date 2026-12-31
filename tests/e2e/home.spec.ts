import { expect, test } from "@playwright/test";
import messages from "../../messages/en-shared.json" with { type: "json" };
import { A11Y_COOKIE } from "../../src/features/accessibility/preferences.ts";

test.use({ javaScriptEnabled: false });

test("the home page renders its localized title and heading without JavaScript", async ({
  page,
}) => {
  await page.goto("/");

  await expect(page).toHaveTitle(messages.Common.appName);
  await expect(page.locator("html")).toHaveAttribute("lang", "en");
  await expect(page.getByRole("main").getByRole("heading", { level: 1 })).toHaveText(
    messages.Common.appName,
  );
});

test("the first render applies only known preferences without JavaScript", async ({
  baseURL,
  context,
  page,
}) => {
  const url = new URL("/", baseURL).href;
  const root = page.locator("html");
  await context.addCookies([{ name: A11Y_COOKIE, url, value: "999.unknown" }]);
  await page.goto("/");
  await expect(root).toHaveAttribute("data-a11y-options", "");
  await expect(root).toHaveAttribute("data-a11y-size", "100");
  const baseline = await root.evaluate((el) => Number.parseFloat(getComputedStyle(el).fontSize));
  await context.addCookies([
    { name: A11Y_COOKIE, url, value: "2%300.unknown.grayscale.grayscale" },
  ]);
  await page.reload();
  await expect(root).toHaveAttribute("data-a11y-options", "grayscale");
  await expect(root).toHaveCSS("font-size", `${baseline * 2}px`);
  await page.locator("summary").click();
  await expect(page.getByRole("combobox")).toBeDisabled();
  await expect(page.getByRole("combobox")).toHaveValue("200");
  await context.addCookies([{ name: A11Y_COOKIE, url, value: "150.%ZZ" }]);
  await page.reload();
  await expect(root).toHaveAttribute("data-a11y-size", "100");
});
