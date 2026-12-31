import { expect, test } from "@playwright/test";
import messages from "../../messages/en.json" with { type: "json" };
import { checkAccessibility, skipToMain } from "../accessibility.ts";

test("sign-in disables submission while pending and lets the user retry after a limit", async ({
  page,
}) => {
  const pending = Promise.withResolvers<void>();
  let submissions = 0;
  await page.route("**/api/auth/sign-in/social", async (route) => {
    submissions++;
    await pending.promise;
    await route.fulfill({ json: {}, status: 429 });
  });
  await page.goto("/en/account");
  await expect(page).toHaveURL("/en");
  const button = page.getByRole("button", { name: /GitHub/ });
  const status = page.getByRole("status");
  await skipToMain(page);
  await page.keyboard.press("Tab");
  await expect(button).toBeFocused();
  await checkAccessibility(page, "signed-out home");
  await page.keyboard.press("Enter");
  try {
    await expect(button).toBeDisabled();
    await expect(button).toBeFocused();
    await expect(status).toHaveText(messages.Home.signingIn);
    await page.keyboard.press("Enter");
  } finally {
    pending.resolve();
  }
  await expect(status).toHaveText(messages.Auth.rateLimited);
  expect(submissions).toBe(1);
  await expect(button).toHaveAccessibleDescription(messages.Auth.rateLimited);
  await expect(button).toBeEnabled();
  await expect(button).toBeFocused();
  await checkAccessibility(page, "sign-in error");
});
