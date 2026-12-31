import { AxeBuilder } from "@axe-core/playwright";
import { expect, type Page } from "@playwright/test";
import messages from "../messages/en.json" with { type: "json" };

export async function skipToMain(page: Page): Promise<void> {
  await page.keyboard.press("Tab");
  await expect(page.getByRole("link", { name: messages.Accessibility.skip })).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(page.getByRole("main")).toBeFocused();
}

export async function checkAccessibility(page: Page, state: string): Promise<void> {
  if (page.context().browser()?.browserType().name() !== "chromium") return;

  // Next.js can stream the title after the page controls are ready.
  await expect(page, `Document title on ${state}`).toHaveTitle(/\S/);
  const { incomplete, violations } = await new AxeBuilder({ page })
    .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"])
    .analyze();

  // Raw results can include form values, account details and invitation codes.
  if (incomplete.length) {
    const rules = incomplete.map(({ id }) => id).join(", ");
    process.stderr.write(`Review ${state} manually for ${rules}\n`);
  }
  expect(
    violations.map(({ id, help, helpUrl, nodes }) => ({ count: nodes.length, help, helpUrl, id })),
    `Accessibility violations on ${state}`,
  ).toEqual([]);
}
