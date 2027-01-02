import { expect } from "@playwright/test";
import english from "../../messages/en.json" with { type: "json" };
import messages from "../../messages/en-shared.json" with { type: "json" };
import { checkAccessibility, skipToMain } from "../accessibility.ts";
import { test } from "../fixture.ts";

const { appName } = messages.Common;

test("a missing page offers a keyboard route home", async ({ page }) => {
  const response = await page.goto("/en/missing");
  expect(response?.status()).toBe(404);
  await expect(page).toHaveTitle(`Page not found · ${appName}`);
  await expect(page.getByRole("main")).toMatchAriaSnapshot(`
    - heading "Page not found" [level=1]
    - paragraph: Check the address or return to the home page.
    - link "Go to the home page":
      - /url: /en
  `);

  await checkAccessibility(page, "missing page");
  const link = page.getByRole("link", { name: "Go to the home page" });
  await skipToMain(page, english.Accessibility.skip);
  await page.keyboard.press("Tab");
  await expect(link).toBeFocused();
  let loaded = false;
  page.once("domcontentloaded", () => {
    loaded = true;
  });
  await page.keyboard.press("Enter");
  await expect(page).toHaveURL("/en");
  await expect(page).toHaveTitle(appName);
  const heading = page.getByRole("heading", { level: 1, name: appName });
  await expect(heading).toBeVisible();

  // A full navigation exposes the new title. A client transition needs a destination cue.
  if (!loaded) {
    const announcement = page.getByRole("alert").filter({ hasText: appName });
    await expect(announcement.or(heading.and(page.locator(":focus"))).first()).toBeAttached();
  }
});
