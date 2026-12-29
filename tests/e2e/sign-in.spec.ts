import { expect, test } from "@playwright/test";
import messages from "../../messages/en.json" with { type: "json" };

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
  await page.goto("/account");
  await expect(page).toHaveURL("/");
  const button = page.getByRole("button", { name: messages.Home.signIn });
  const status = page.getByRole("status");
  await page.keyboard.press("Tab");
  await expect(button).toBeFocused();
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
});
