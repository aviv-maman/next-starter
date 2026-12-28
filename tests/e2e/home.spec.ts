import { expect, test } from "@playwright/test";

test("the home page has a localized title and one main heading", async ({ page }) => {
  await page.goto("/");

  await expect(page).toHaveTitle("Next.js starter");
  await expect(page.locator("html")).toHaveAttribute("lang", "en");
  await expect(page.getByRole("main").getByRole("heading", { level: 1 })).toHaveText(
    "Next.js starter",
  );
});

test.describe("server rendering", () => {
  test.use({ javaScriptEnabled: false });

  test("the translated instructions work without JavaScript", async ({ page }) => {
    await page.goto("/");

    await expect(page.getByRole("main").locator("p")).toHaveText(
      "Edit src/app/page.tsx to change this page. The English text lives in messages/en.json.",
    );
  });
});
