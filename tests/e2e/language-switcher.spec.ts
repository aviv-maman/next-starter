import { expect } from "@playwright/test";
import hebrew from "../../messages/he.json" with { type: "json" };
import { checkAccessibility } from "../accessibility.ts";
import { test } from "../fixture.ts";

test.describe("Hebrew browser without JavaScript", () => {
  test.use({ javaScriptEnabled: false, locale: "he-IL" });

  test("choosing English overrides the browser preference on the next visit", async ({ page }) => {
    await page.goto("/");
    await expect(page).toHaveURL("/he");
    await page.getByRole("link", { name: "English" }).click();
    await expect(page).toHaveURL("/en");
    await page.goto("/");
    await expect(page).toHaveURL("/en");
  });
});

test("the language link includes repeated filters and the current fragment before activation", async ({
  page,
}) => {
  await page.goto("/en?tag=a&tag=b#first");
  const link = page.getByRole("link", { name: "עברית" });
  await expect(link).toHaveAttribute("href", "/he?tag=a&tag=b#first");
  await page.locator('a[href="#main"]').click();
  await expect(link).toHaveAttribute("href", "/he?tag=a&tag=b#main");
  await page.goBack();
  await expect(link).toHaveAttribute("href", "/he?tag=a&tag=b#first");
  await page.evaluate(() => history.replaceState(null, "", "#second"));
  await expect(link).toHaveAttribute("href", "/he?tag=a&tag=b#second");
});

test("keyboard switching remembers the language and respects a shared URL", async ({ page }) => {
  await page.setViewportSize({ height: 640, width: 320 });
  await page.goto("/en?view=compact");
  await page.locator("summary").click();
  await page.getByLabel("Text size").selectOption("200");
  const link = page.getByRole("link", { name: "עברית" });
  await expect(link).toHaveAttribute("lang", "he");
  await expect(link).toHaveAttribute("hreflang", "he");
  await link.press("Enter");
  await expect(page).toHaveURL("/he?view=compact");
  const html = page.locator("html");
  await expect(html).toHaveAttribute("dir", "rtl");
  await expect(html).toHaveAttribute("lang", "he");
  await expect(html).toHaveAttribute("data-a11y-size", "200");
  await expect(page.getByRole("main")).toContainText("messages/he.json");
  const languages = page.getByRole("navigation", { name: hebrew.Language.label });
  await expect(languages.locator("[aria-current=true]")).toHaveText("עברית");
  expect(await html.evaluate((el) => el.scrollWidth <= el.clientWidth)).toBe(true);
  await checkAccessibility(page, "Hebrew with enlarged text");
  await page.goto("/");
  await expect(page).toHaveURL("/he");
  await page.reload();
  await expect(html).toHaveAttribute("lang", "he");
  await page.goto("/en");
  await expect(html).toHaveAttribute("dir", "ltr");
  await page.goto("/");
  await expect(page).toHaveURL("/en");
});

test("a language link works even when the browser cannot save the preference", async ({
  page,
  request,
}) => {
  await page.route("**/he", async (route) => {
    const response = await request.get(route.request().url());
    await route.fulfill({ headers: { ...response.headers(), "set-cookie": "" }, response });
  });
  await page.goto("/en");
  await page.getByRole("link", { name: "עברית" }).click();
  await expect(page).toHaveURL("/he");
  await expect(page.locator("html")).toHaveAttribute("lang", "he");
  await page.goto("/");
  await expect(page).toHaveURL("/en");
});
