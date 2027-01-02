import { expect, type Route } from "@playwright/test";
import messages from "../../messages/en.json" with { type: "json" };
import { A11Y_COOKIE } from "../../src/features/accessibility/preferences.ts";
import { checkAccessibility } from "../accessibility.ts";
import { test } from "../fixture.ts";

const labels = messages.Accessibility;

test("a delayed refresh preserves newer menu changes and rendered styles", async ({
  context,
  page,
}) => {
  await page.goto("/en/test-accessibility");
  const root = page.locator("html");
  const baseline = await root.evaluate((el) => Number.parseFloat(getComputedStyle(el).fontSize));
  await page.getByText(labels.title, { exact: true }).click();
  const size = page.getByLabel(labels.textSize);
  const grayscale = page.getByLabel(labels.grayscale);
  const refresh = page.getByRole("button", { name: "Refresh" });
  await size.selectOption("150");
  await grayscale.check();

  const pending = Promise.withResolvers<Route>();
  await page.route("**/test-accessibility**", pending.resolve, { times: 1 });
  await refresh.click();
  const route = await pending.promise;
  const response = await route.fetch();
  await expect(refresh).toBeDisabled();
  await size.selectOption("200");
  await grayscale.uncheck();
  await route.fulfill({ response });
  await expect(refresh).toBeEnabled();

  await expect(size).toHaveValue("200");
  await expect(grayscale).not.toBeChecked();
  expect((await context.cookies()).find(({ name }) => name === A11Y_COOKIE)?.value).toBe("200");
  await expect(root).toHaveAttribute("data-a11y-size", "200");
  await expect(root).toHaveAttribute("data-a11y-options", "");
  await expect(root).toHaveCSS("font-size", `${baseline * 2}px`);
  await expect(root).toHaveCSS("filter", "none");
});

test("the keyboard menu and language controls fit at every text size", async ({ page }) => {
  await page.setViewportSize({ height: 640, width: 320 });
  await page.goto("/en");
  const summary = page.getByText(labels.title, { exact: true });
  const size = page.getByLabel(labels.textSize);
  const reset = page.getByRole("button", { name: labels.reset });
  const language = page.getByRole("link", { name: "עברית" });
  const root = page.locator("html");
  const baseline = await root.evaluate((el) => Number.parseFloat(getComputedStyle(el).fontSize));
  await page.keyboard.press("Tab");
  await page.keyboard.press("Tab");
  await expect(summary).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(size).toBeEnabled();
  await expect(summary).toBeFocused();
  await page.keyboard.press("Tab");
  await expect(size).toBeFocused();
  await checkAccessibility(page, "open accessibility menu");

  await page.keyboard.press("ArrowDown");
  await expect(size).toHaveValue("125");
  await page.keyboard.press("Tab");
  const contrast = page.getByLabel(labels.highContrast);
  await expect(contrast).toBeFocused();
  await page.keyboard.press("Space");
  await expect(contrast).toBeChecked();
  await page.getByLabel(labels.textSpacing).check();
  await page.getByLabel(labels.readableFont).check();
  for (const value of ["100", "125", "150", "200"]) {
    await size.selectOption(value);
    await expect(root).toHaveCSS("font-size", `${(Number(value) * baseline) / 100}px`);
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(
      320,
    );
  }
  await expect(language).toHaveCSS("font-size", `${baseline * 2}px`);
  await page.getByLabel(labels.grayscale).check();
  await page.getByLabel(labels.highlightLinks).check();
  await page.getByLabel(labels.reducedMotion).check();
  await page.getByLabel(labels.largeCursor).check();
  if (await page.evaluate(() => matchMedia("(any-pointer: fine)").matches)) {
    await expect(size).toHaveCSS("cursor", /^url\(/);
    const width = await size.evaluate(async (select) => {
      const cursor = getComputedStyle(select).cursor;
      const url = cursor.match(/^url\("([^"]+)"\)/)?.[1];
      if (!url) throw new Error("Missing large cursor URL");
      const image = new Image();
      image.src = url;
      await image.decode();
      return image.naturalWidth;
    });
    expect(width).toBeGreaterThan(0);
  }
  await expect(root).toHaveCSS("filter", /grayscale/);
  await expect(language).toHaveCSS("transition-property", "none");
  await expect(page.getByRole("link", { name: labels.skip })).toHaveCSS(
    "text-decoration-style",
    "double",
  );
  await checkAccessibility(page, "combined accessibility preferences");
  await reset.press("Enter");
  await expect(reset).toBeFocused();
  await expect(page.getByRole("status").filter({ hasText: labels.defaults })).toBeVisible();
  await expect(size).toHaveValue("100");
  await expect(root).toHaveCSS("font-size", `${baseline}px`);
  await expect(page.getByRole("checkbox", { checked: true })).toHaveCount(0);
  await summary.press("Space");
  await expect(size).toBeHidden();
  await expect(summary).toBeFocused();
  await page.keyboard.press("Tab");
  await expect(language).toBeFocused();
});

test("Escape closes the accessibility menu and restores focus to its summary", async ({ page }) => {
  for (const locale of ["en", "he"]) {
    await page.goto(`/${locale}`);
    const header = page.getByRole("banner");
    const summary = header.locator("summary");
    await summary.press("Enter");
    const size = header.getByRole("combobox");
    await expect(size).toBeEnabled();
    await page.keyboard.press("Tab");
    await expect(size).toBeFocused();
    await page.keyboard.press("Escape");
    await expect(size).toBeHidden();
    await expect(summary).toBeFocused();
  }
});

test("React and CSS follow system changes independently of saved choices", async ({ page }) => {
  await page.emulateMedia({ contrast: "no-preference", reducedMotion: "no-preference" });
  await page.goto("/en/test-accessibility");
  await page.getByText(labels.title, { exact: true }).click();
  const motion = page.getByLabel(labels.reducedMotion);
  const contrast = page.getByLabel(labels.highContrast);
  const grayscale = page.getByLabel(labels.grayscale);
  const reset = page.getByRole("button", { name: labels.reset });
  const root = page.locator("html");
  const main = page.getByRole("main");
  const fine = await page.evaluate(() => matchMedia("(any-pointer: fine)").matches);
  await expect(main).toHaveAttribute("data-fine-pointer", String(fine));
  await expect(main).toHaveAttribute("data-reduce-motion", "false");
  await expect(main).toHaveAttribute("data-increase-contrast", "false");
  await grayscale.check();
  await expect(root).toHaveCSS("filter", /grayscale/);
  await page.emulateMedia({ forcedColors: "active", reducedMotion: "reduce" });
  await expect(main).toHaveAttribute("data-forced-colors", "true");
  await expect(main).toHaveAttribute("data-reduce-motion", "true");
  await expect(root).toHaveCSS("filter", "none");
  await expect(grayscale).toBeChecked();
  await expect(motion).not.toBeChecked();
  await reset.click();
  await expect(root).toHaveAttribute("data-a11y-options", "");
  await expect(main).toHaveAttribute("data-reduce-motion", "true");
  await expect(reset).toHaveCSS("transition-property", "none");
  await page.emulateMedia({
    contrast: "more",
    forcedColors: "none",
    reducedMotion: "no-preference",
  });
  await expect(main).toHaveAttribute("data-forced-colors", "false");
  await expect(main).toHaveAttribute("data-reduce-motion", "false");
  await expect(main).toHaveAttribute("data-increase-contrast", "true");
  await expect(contrast).not.toBeChecked();
  await expect(reset).toHaveCSS("transition-property", "all");
  await expect(reset).toHaveCSS("border-top-style", "solid");
  await page.emulateMedia({ contrast: "no-preference" });
  await expect(main).toHaveAttribute("data-increase-contrast", "false");
  expect((await page.context().cookies()).some(({ name }) => name === A11Y_COOKIE)).toBe(false);

  await motion.check();
  await contrast.check();
  await expect(main).toHaveAttribute("data-reduce-motion", "true");
  await expect(main).toHaveAttribute("data-increase-contrast", "true");
});

test("the menu keeps the server settings and stays usable when cookie access fails", async ({
  baseURL,
  context,
  page,
}) => {
  const url = new URL("/", baseURL).href;
  await context.addCookies([{ name: A11Y_COOKIE, url, value: "150.grayscale" }]);
  await page.addInitScript(() => {
    const blocked = (): never => {
      throw new DOMException("Cookie access blocked", "SecurityError");
    };
    if (window.cookieStore) window.cookieStore.get = async () => blocked();
    Object.defineProperty(document, "cookie", { get: blocked, set: blocked });
  });
  await page.goto("/en");
  await page.getByText(labels.title, { exact: true }).click();
  const size = page.getByLabel(labels.textSize);
  await expect(size).toBeEnabled();
  await expect(size).toHaveValue("150");
  await expect(page.getByLabel(labels.grayscale)).toBeChecked();
  await size.selectOption("200");
  await expect(page.locator("html")).toHaveAttribute("data-a11y-size", "200");
  await page.getByRole("button", { name: labels.reset }).click();
  await expect(size).toHaveValue("100");
  await expect(page.locator("html")).toHaveCSS("filter", "none");
  expect(await page.pageErrors()).toHaveLength(0);
});

test("silently ignored saves and resets stay local across sync events", async ({
  baseURL,
  context,
  page,
}) => {
  const url = new URL("/", baseURL).href;
  await context.addCookies([{ name: A11Y_COOKIE, url, value: "150.grayscale" }]);
  await page.goto("/en");
  await page.getByText(labels.title, { exact: true }).click();
  const size = page.getByLabel(labels.textSize);
  await expect(size).toBeEnabled();
  const observer = await page.evaluateHandle((name) => {
    const state = { broadcasts: 0, cookie: document.cookie, reads: 0 };
    const channel = new BroadcastChannel(name);
    channel.onmessage = () => state.broadcasts++;
    Object.defineProperty(window, "cookieStore", { value: undefined });
    Object.defineProperty(document, "cookie", {
      get() {
        state.reads++;

        return state.cookie;
      },
      set() {},
    });

    return { channel, state };
  }, A11Y_COOKIE);

  const sync = async (event: "pageshow" | "message"): Promise<void> => {
    const reads = await observer.evaluate(({ channel, state }, trigger) => {
      if (trigger === "pageshow") {
        window.dispatchEvent(new PageTransitionEvent("pageshow", { persisted: true }));
      } else {
        channel.postMessage(null);
      }

      return state.reads;
    }, event);
    await expect.poll(() => observer.evaluate(({ state }) => state.reads)).toBeGreaterThan(reads);
  };

  await size.selectOption("200");
  await sync("pageshow");
  await expect(size).toHaveValue("200");
  await page.getByRole("button", { name: labels.reset }).click();
  await sync("message");
  await expect(size).toHaveValue("100");
  await expect(page.getByLabel(labels.grayscale)).not.toBeChecked();
  expect(await observer.evaluate(({ state }) => state.broadcasts)).toBe(0);

  // A different, confirmed save in another tab must still take effect.
  await observer.evaluate(({ state }, name) => {
    state.cookie = `${name}=125`;
  }, A11Y_COOKIE);
  await sync("message");
  await expect(size).toHaveValue("125");
});

test("a delayed cookie read uses the latest save, even if it differs from the broadcast", async ({
  page,
}) => {
  await page.goto("/en");
  await page.locator("summary").click();
  const size = page.getByLabel(labels.textSize);
  await size.selectOption("125");
  await expect(size).toHaveValue("125");

  // WebKit sees the old cookie once. A second save overtakes the announcement.
  await page.evaluate((name) => {
    let size = "125";
    Object.defineProperty(window, "cookieStore", { value: undefined });
    Object.defineProperty(document, "cookie", {
      get() {
        const cookie = `${name}=${size}`;
        size = "200";
        return cookie;
      },
    });
    const channel = new BroadcastChannel(name);
    channel.postMessage("150");
    channel.close();
  }, A11Y_COOKIE);
  await expect(size).toHaveValue("200");
  await expect(page.locator("html")).toHaveAttribute("data-a11y-size", "200");
});

test("a competing save can confirm the previous cookie value", async ({ context, page }) => {
  await page.goto("/en");
  const other = await context.newPage();
  await other.goto("/en");
  for (const tab of [page, other]) await tab.locator("summary").click();
  const size = page.getByLabel(labels.textSize);
  const otherSize = other.getByLabel(labels.textSize);
  await size.selectOption("200");
  await expect(otherSize).toHaveValue("200");

  // The competing write wins before this tab can confirm its own change.
  await page.evaluate(() => {
    Object.defineProperty(document, "cookie", {
      configurable: true,
      set() {
        Reflect.deleteProperty(document, "cookie");
      },
    });
  });
  await size.selectOption("125");
  await expect(size).toHaveValue("125");
  await otherSize.selectOption("200");
  await expect(size).toHaveValue("200");
});

test("browser cookie reads decode once and ignore malformed escapes", async ({
  baseURL,
  context,
  page,
}) => {
  const url = new URL("/", baseURL).href;
  await page.goto("/en");
  await page.getByText(labels.title, { exact: true }).click();
  const size = page.getByLabel(labels.textSize);
  await expect(size).toBeEnabled();
  for (const [value, expected] of [
    ["2%300.grayscale", "200"],
    ["150.%ZZ", "100"],
    ["2%25300.grayscale", "100"],
  ] as const) {
    await context.addCookies([{ name: A11Y_COOKIE, url, value }]);
    await page.evaluate(() =>
      window.dispatchEvent(new PageTransitionEvent("pageshow", { persisted: true })),
    );
    await expect(size).toHaveValue(expected);
    await expect(page.getByLabel(labels.grayscale)).toBeChecked({
      checked: value.includes("grayscale"),
    });
  }
});

test("preferences survive navigation and reload, and reset across tabs", async ({
  context,
  page,
}) => {
  await page.goto("/en/missing");
  const root = page.locator("html");
  const other = await context.newPage();
  await other.goto("/en");
  await other.getByText(labels.title, { exact: true }).click();
  await page.getByText(labels.title, { exact: true }).click();
  await page.getByLabel(labels.textSize).selectOption("150");
  await page.getByLabel(labels.grayscale).check();
  await expect(other.getByLabel(labels.textSize)).toHaveValue("150");
  await expect(other.getByLabel(labels.grayscale)).toBeChecked();

  await Promise.all([
    page.getByLabel(labels.textSize).selectOption("125"),
    other.getByLabel(labels.textSize).selectOption("200"),
  ]);
  const saved = (await context.cookies()).find(({ name }) => name === A11Y_COOKIE);
  const size = saved?.value.split(".")[0] ?? "";
  expect(["125", "200"]).toContain(size);
  await expect(page.getByLabel(labels.textSize)).toHaveValue(size);
  await expect(other.getByLabel(labels.textSize)).toHaveValue(size);

  await page.getByRole("link", { name: messages.NotFound.back }).click();
  await expect(page).toHaveURL("/en");
  await expect(root).toHaveCSS("filter", /grayscale/);
  await page.reload();
  await expect(root).toHaveAttribute("data-a11y-size", size);
  await expect(root).toHaveCSS("filter", /grayscale/);
  await other.getByRole("button", { name: labels.reset }).click();
  await expect(root).toHaveCSS("filter", "none");
  await expect(root).toHaveAttribute("data-a11y-size", "100");
  expect((await context.cookies()).some(({ name }) => name === A11Y_COOKIE)).toBe(false);
});
