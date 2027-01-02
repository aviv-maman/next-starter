import { expect } from "@playwright/test";
import english from "../../messages/en.json" with { type: "json" };
import messages from "../../messages/en-shared.json" with { type: "json" };
import hebrew from "../../messages/he.json" with { type: "json" };
import { A11Y_COOKIE } from "../../src/features/accessibility/preferences.ts";
import { test } from "../fixture.ts";

test.use({ javaScriptEnabled: false });

test("Hebrew renders right-to-left without JavaScript and keeps file paths readable", async ({
  page,
}) => {
  const response = await page.goto("/he/missing");
  expect(response?.status()).toBe(404);
  await expect(page).toHaveTitle(`הדף לא נמצא · ${messages.Common.appName}`);
  const home = page.getByRole("link", { name: "עבור לדף הבית" });
  await expect(home).toHaveAttribute("href", "/he");
  await home.click();
  await expect(page).toHaveURL("/he");
  await expect(page.locator("html")).toHaveAttribute("lang", "he");
  await expect(page.locator("html")).toHaveAttribute("dir", "rtl");
  await expect(page.locator('code[dir="ltr"]')).toHaveText([
    "src/app/[locale]/page.tsx",
    "messages/he.json",
  ]);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(messages.Common.appName);
});

test("missing pages and files offer a route home without JavaScript", async ({ page }) => {
  for (const [path, locale, dir, labels] of [
    ["/he/fr", "he", "rtl", hebrew.NotFound],
    ["/he/missing.png", "he", "rtl", hebrew.NotFound],
    ["/en/fr", "en", "ltr", english.NotFound],
    ["/en/missing", "en", "ltr", english.NotFound],
    ["/en/missing.svg", "en", "ltr", english.NotFound],
    ["/missing.txt", "en", "ltr", english.NotFound],
  ] as const) {
    const response = await page.goto(path);
    expect(response?.status()).toBe(404);
    await expect(page.locator("html")).toHaveAttribute("lang", locale);
    await expect(page.locator("html")).toHaveAttribute("dir", dir);
    await expect(page.getByRole("heading", { level: 1 })).toHaveText(labels.missing);
    await expect(page.getByRole("link", { name: labels.back })).toHaveAttribute(
      "href",
      `/${locale}`,
    );
  }
  await page.getByRole("link", { name: english.NotFound.back }).click();
  await expect(page).toHaveURL("/en");
});

test("the home page renders its localized title and heading without JavaScript", async ({
  page,
}) => {
  await page.goto("/");

  await expect(page).toHaveURL("/en");
  await expect(page).toHaveTitle(messages.Common.appName);
  await expect(page.locator('meta[name="robots"][content*="noindex"]')).toHaveCount(0);
  await expect(page.locator("html")).toHaveAttribute("lang", "en");
  await expect(page.locator("html")).toHaveAttribute("dir", "ltr");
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
  await page.goto("/en");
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
