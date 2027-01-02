import { expect, type Page } from "@playwright/test";
import english from "../../messages/en.json" with { type: "json" };
import messages from "../../messages/en-shared.json" with { type: "json" };
import hebrew from "../../messages/he.json" with { type: "json" };
import hebrewShared from "../../messages/he-shared.json" with { type: "json" };
import { A11Y_COOKIE } from "../../src/features/accessibility/preferences.ts";
import { checkAccessibility, skipToMain } from "../accessibility.ts";
import { test } from "../fixture.ts";

const { appName } = messages.Common;

test.use({ injectFailures: true });

test.beforeEach(async ({ page }) => {
  await page.clock.install();
});

test("English fills missing Hebrew namespaces and labels without replacing Hebrew siblings", async ({
  baseURL,
  page,
}) => {
  await page
    .context()
    .addCookies([{ name: "failure", url: new URL("/", baseURL).href, value: "fallback" }]);
  await page.goto("/he");
  const header = page.getByRole("banner");
  await expect(header.getByRole("navigation")).toHaveAccessibleName(english.Language.label);
  await expect(header.locator('a[href="#main"]')).toHaveAccessibleName(english.Accessibility.skip);
  await header.locator("summary").click();
  await expect(header.locator('select[name="textSize"]')).toHaveAccessibleName(
    hebrew.Accessibility.textSize,
  );
});

test("server and client controls stay named when the Hebrew recovery label is missing", async ({
  baseURL,
  page,
}) => {
  await page
    .context()
    .addCookies([{ name: "failure", url: new URL("/", baseURL).href, value: "translation" }]);
  await page.goto("/he");
  const header = page.getByRole("banner");
  const skip = header.locator('a[href="#main"]');
  const size = header.locator('select[name="textSize"]');
  await expect(skip).toHaveAccessibleName(messages.Errors.failed);
  await header.locator("summary").click();
  await expect(size).toBeEnabled();
  await expect(size).toHaveAccessibleName(messages.Errors.failed);

  await page.context().clearCookies({ name: "failure" });
  await page.reload();
  await expect(skip).toHaveAccessibleName(hebrew.Accessibility.skip);
  await header.locator("summary").click();
  await expect(size).toHaveAccessibleName(hebrew.Accessibility.textSize);
});

for (const [target, locale, labels] of [
  ["page", "en", messages.Errors],
  ["layout", "he", hebrewShared.Errors],
] as const) {
  test(`a ${target} error offers a full navigation home in ${locale}`, async ({
    baseURL,
    context,
    page,
  }) => {
    const url = new URL("/", baseURL).href;
    await context.addCookies([{ name: "failure", url, value: target }]);
    await page.goto(`/${locale}/test-recovery`);
    const main = page.getByRole("main");
    await expect(main.getByText(labels.hint, { exact: true })).toBeVisible();
    const home = main.getByRole("link", { name: labels.home });
    await expect(home).toHaveAttribute("href", `/${locale}`);
    await main.getByRole("button", { name: labels.retry }).press("Tab");
    await expect(home).toBeFocused();
    await context.clearCookies({ name: "failure" });
    const navigation = page.waitForEvent("domcontentloaded");
    await page.keyboard.press("Enter");
    await navigation;
    await expect(page).toHaveURL(`/${locale}`);
    await expect(page.getByRole("heading", { name: "Recovered" })).toBeVisible();
  });
}

async function retryAndCheckKeyboardRecovery(
  page: Page,
  recoveredTitle = "Recovered",
): Promise<void> {
  const main = page.getByRole("main");
  const headingFocus = await page.evaluateHandle(() => {
    const events: string[] = [];
    document.addEventListener("focusin", (event) => {
      if (event.target instanceof HTMLHeadingElement) events.push(event.target.textContent);
    });

    return events;
  });
  await page.keyboard.press("Enter");
  await expect(page).toHaveTitle(recoveredTitle);
  const destination = main.getByRole("heading", { level: 1, name: recoveredTitle });
  await expect(destination).toBeVisible();
  await expect(page.getByRole("button", { name: messages.Errors.retry })).toHaveCount(0);
  // The previous retry's alert may still be present while the new title streams.
  const announcement = page.getByRole("alert").filter({ hasText: recoveredTitle });
  const cue = destination.and(page.locator(":focus")).or(announcement);
  await expect(cue).toHaveCount(1);
  // A later fallback must not duplicate a route announcement.
  await page.clock.runFor(200);
  await expect(cue).toHaveCount(1);
  if (recoveredTitle === appName) await expect(destination).toBeFocused();
  const announced = (await announcement.count()) === 1;
  if (announced) await expect(announcement).toHaveText(recoveredTitle);
  expect(await headingFocus.jsonValue()).toEqual(announced ? [] : [recoveredTitle]);
  await headingFocus.dispose();

  await page.keyboard.press("Tab");
  // After an announcement WebKit can restart tab order at the skip link.
  if (await page.locator('a[href="#main"]:focus').count()) {
    await page.keyboard.press("Enter");
    await page.keyboard.press("Tab");
  }
  await expect(main.getByText("Details", { exact: true })).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(main.getByText("The request succeeded.")).toBeVisible();
}

for (const [target, changeTitle] of [
  ["page", false],
  ["page", true],
  ["layout", false],
] as const) {
  const scenario = changeTitle ? "page failure with a new title" : `${target} failure`;
  test(`a second ${scenario} returns keyboard users to the error heading`, async ({
    baseURL,
    page,
  }) => {
    const url = new URL("/", baseURL).href;
    await page.context().addCookies([{ name: "failure", url, value: target }]);
    // A title change can announce just the app name while the page still fails.
    if (changeTitle) {
      await page.context().addCookies([{ name: "initialTitle", url, value: "true" }]);
    }
    await page.goto("/en");
    const retry = page.getByRole("button", { name: messages.Errors.retry });
    const failure = page.getByRole("heading", { name: messages.Errors.failed });
    await expect(failure).toBeVisible();
    if (changeTitle) {
      await expect(page).toHaveTitle("Initial page");
      await page.context().clearCookies({ name: "initialTitle" });
    }
    if (target === "page") await skipToMain(page, english.Accessibility.skip);
    await page.keyboard.press("Tab");
    await expect(retry).toBeFocused();
    await page.keyboard.press("Enter");
    await expect(failure).toBeFocused();
    if (changeTitle) {
      await expect(page).toHaveTitle(appName);
      await expect(page.getByRole("alert")).toHaveText(appName);
    }
    await page.keyboard.press("Tab");
    await expect(retry).toBeFocused();
    await page.context().clearCookies({ name: "failure" });
    await retryAndCheckKeyboardRecovery(page);
  });
}

for (const target of ["page", "layout"]) {
  test(`Hebrew survives a ${target} failure and retry`, async ({ baseURL, page }) => {
    await page
      .context()
      .addCookies([{ name: "failure", url: new URL("/", baseURL).href, value: target }]);
    await page.goto("/he");
    await expect(page.getByRole("heading", { name: "משהו השתבש" })).toBeVisible();
    await expect(page.getByRole("main").getByRole("link")).toHaveCount(0);
    await expect(page.locator("html")).toHaveAttribute("lang", "he");
    await expect(page.locator("html")).toHaveAttribute("dir", "rtl");
    if (target === "layout") await expect(page).toHaveTitle(`משהו השתבש · ${appName}`);
    await checkAccessibility(page, `Hebrew ${target} error`);
    if (target === "page") await skipToMain(page, hebrew.Accessibility.skip);
    await page.context().clearCookies({ name: "failure" });
    await page.getByRole("button", { name: "נסה שוב" }).click();
    await expect(page.getByRole("heading", { name: "Recovered" })).toBeVisible();
    await expect(page).toHaveURL("/he");
    await expect(page.locator("html")).toHaveAttribute("dir", "rtl");
  });
}

test("Retry works when the global error page cannot read cookies", async ({
  baseURL,
  context,
  page,
}) => {
  const url = new URL("/", baseURL).href;
  await context.addCookies([
    { name: "failure", url, value: "layout" },
    { name: A11Y_COOKIE, url, value: "200.highContrast" },
  ]);
  // Block browser reads while keeping the saved settings on requests to the server.
  await page.addInitScript(() => {
    const blocked = (): never => {
      throw new DOMException("Cookie access blocked", "SecurityError");
    };
    if (window.cookieStore) window.cookieStore.get = async () => blocked();
    Object.defineProperty(document, "cookie", { get: blocked });
  });
  await page.goto("/en");
  const root = page.locator("html");
  const retry = page.getByRole("button", { name: messages.Errors.retry });
  await expect(root).toHaveAttribute("data-a11y-size", "100");
  await expect(root).toHaveAttribute("data-a11y-options", "");
  await page.keyboard.press("Tab");
  await expect(retry).toBeFocused();
  await context.clearCookies({ name: "failure" });
  await page.keyboard.press("Enter");
  await expect(page.getByRole("heading", { name: "Recovered" })).toBeVisible();
  await expect(root).toHaveAttribute("data-a11y-size", "200");
  await expect(root).toHaveAttribute("data-a11y-options", "highContrast");
});

test("Hebrew layout recovery preserves saved text size and contrast", async ({ baseURL, page }) => {
  const baseline = await page.evaluate(() =>
    Number.parseFloat(getComputedStyle(document.documentElement).fontSize),
  );
  const url = new URL("/", baseURL).href;
  await page.context().addCookies([
    { name: "failure", url, value: "layout" },
    { name: A11Y_COOKIE, url, value: "200.highContrast.unknown" },
  ]);
  await page.goto("/he");
  const root = page.locator("html");
  const retry = page.getByRole("button", { name: "נסה שוב" });
  await expect(retry).toBeVisible();
  await expect(root).toHaveAttribute("data-a11y-options", "highContrast");
  await expect(root).toHaveCSS("font-size", `${baseline * 2}px`);
  await expect(retry).toHaveCSS("font-size", `${baseline * 2}px`);
  await expect(retry).toHaveCSS("border-top-width", "2px");
  await page.context().clearCookies({ name: "failure" });
  await retry.click();
  await expect(page.getByRole("heading", { name: "Recovered" })).toBeVisible();
  await expect(root).toHaveAttribute("data-a11y-options", "highContrast");
  await expect(root).toHaveCSS("font-size", `${baseline * 2}px`);
  await page.getByText(hebrew.Accessibility.title, { exact: true }).click();
  await expect(page.getByLabel(hebrew.Accessibility.highContrast)).toBeChecked();
  await expect(page.getByLabel(hebrew.Accessibility.textSize)).toHaveValue("200");
});

for (const target of ["page", "layout", "same title"]) {
  const sameTitle = target === "same title";
  const recoveredTitle = sameTitle ? appName : "Recovered";
  const scenario = sameTitle ? "a page error with the same title" : `a ${target} error`;
  test(`retry recovers from ${scenario} without displaying diagnostics`, async ({
    baseURL,
    page,
  }) => {
    const url = new URL("/", baseURL).href;
    await page
      .context()
      .addCookies([
        { name: "failure", url, value: sameTitle ? "page" : target },
        ...(sameTitle ? [{ name: "inheritTitle", url, value: "true" }] : []),
      ]);
    await page.goto("/en");
    const main = page.getByRole("main");
    await expect(main).toMatchAriaSnapshot(`
      - heading "Something went wrong" [level=1]
      - paragraph: ${messages.Errors.hint}
      - button "Try again"
    `);
    await expect(main.getByRole("link")).toHaveCount(0);
    await expect(main).not.toContainText("Synthetic failure");
    if (target === "layout") {
      const html = page.locator("html");
      await expect(html).toHaveAttribute("lang", "en");
      await expect(html).toHaveAttribute("dir", "ltr");
      await expect(page).toHaveTitle(`Something went wrong · ${appName}`);
    }
    if (sameTitle) await expect(page).toHaveTitle(appName);
    if (!sameTitle) await checkAccessibility(page, `${target} error boundary`);
    await page.context().clearCookies({ name: "failure" });
    if (target !== "layout") await skipToMain(page, english.Accessibility.skip);
    await page.keyboard.press("Tab");
    await expect(page.getByRole("button", { name: "Try again" })).toBeFocused();
    await retryAndCheckKeyboardRecovery(page, recoveredTitle);
  });
}

test("retry preserves focus already placed on a recovered control", async ({ baseURL, page }) => {
  await page
    .context()
    .addCookies([{ name: "failure", url: new URL("/", baseURL).href, value: "layout" }]);
  await page.goto("/en");
  await page.context().clearCookies({ name: "failure" });
  // Move focus as soon as the new control appears, before any deferred fallback runs.
  await page.evaluate(() => {
    const observer = new MutationObserver(() => {
      const control = document.querySelector<HTMLElement>("main summary");
      if (!control) return;
      observer.disconnect();
      control.focus();
    });
    observer.observe(document, { childList: true, subtree: true });
  });
  await page.getByRole("button", { name: "Try again" }).click();
  const control = page.getByText("Details", { exact: true });
  await expect(control).toBeFocused();
  await page.clock.runFor(200);
  await page.keyboard.press("Enter");
  await expect(page.getByText("The request succeeded.")).toBeVisible();
});
