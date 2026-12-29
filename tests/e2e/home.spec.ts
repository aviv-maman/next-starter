import { expect, test } from "@playwright/test";
import messages from "../../messages/en-shared.json" with { type: "json" };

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
