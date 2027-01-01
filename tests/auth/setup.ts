import { ok } from "node:assert/strict";
import { after, before } from "node:test";
import { expect, type Locator, type Page } from "@playwright/test";
import type { Locale } from "next-intl";
import messages from "../../messages/en.json" with { type: "json" };
import shared from "../../messages/en-shared.json" with { type: "json" };
import hebrew from "../../messages/he.json" with { type: "json" };
import { type Application, buildApplication } from "../browser-setup.ts";
import { browserURL } from "../env.ts";

// The auth files run serially in one Node process. Only the compiled app is shared.
const resources = new AsyncDisposableStack();
let app: Application;

before(async () => {
  app = await buildApplication("auth", resources);
});
after(() => resources.disposeAsync());

export function application(): Application {
  return app;
}

export async function expectPrivateMetadata(page: Page, title: string): Promise<void> {
  await expect(page).toHaveTitle(`${title} · ${shared.Common.appName}`);
  await expect(page.locator('meta[name="robots"]')).toHaveAttribute("content", /\bnoindex\b/);
}

export async function expectSessionTimes(
  container: Locator,
  timestamps: string,
  locale: Locale,
): Promise<void> {
  const [createdAt, expiresAt] = timestamps.split("|");
  ok(createdAt && expiresAt && createdAt !== expiresAt);
  const format = new Intl.DateTimeFormat(locale, {
    dateStyle: "medium",
    timeStyle: "long",
    timeZone: "UTC",
  });
  const checkTime = async (timestamp: string): Promise<string> => {
    // PostgreSQL stores these UTC timestamps without a time zone.
    const date = new Date(`${timestamp.replace(" ", "T")}Z`);
    const text = format.format(date);
    await expect(container.locator(`time[datetime="${date.toISOString()}"]`)).toHaveText(text);

    return text;
  };

  await expect(container.locator("time")).toHaveCount(2);
  const catalog = { en: messages, he: hebrew }[locale];
  const expected = catalog.Account.sessionTimes
    .replace("<signedIn></signedIn>", await checkTime(createdAt))
    .replace("<expires></expires>", await checkTime(expiresAt));
  await expect(container).toHaveText(expected);
}

export async function mockGitHubApproval(page: Page, code: "alex" | "sam"): Promise<Locator> {
  const label = "Approve sign-in";
  await page.route("https://github.com/login/oauth/authorize**", async (route) => {
    const state = new URL(route.request().url()).searchParams.get("state");
    if (!state) throw new Error("Missing OAuth state");
    const callback = new URL("/api/auth/callback/github", browserURL(false));
    callback.search = new URLSearchParams({ code, state }).toString();
    // A link lets the test choose when to return and works across browsers, including WebKit.
    await route.fulfill({
      body: `<a href="${callback.href}">${label}</a>`,
      contentType: "text/html",
    });
  });

  return page.getByRole("link", { name: label });
}

export async function signInDirectly(page: Page, code: "alex" | "sam"): Promise<void> {
  const response = await page.request.post("/api/auth/sign-in/social", {
    data: { callbackURL: "/en/account", provider: "github", requestSignUp: true },
    headers: { origin: browserURL(false) },
  });
  if (response.status() !== 200) throw new Error(`Sign-in returned ${response.status()}`);
  const state = new URL((await response.json()).url).searchParams.get("state");
  if (!state) throw new Error("Missing OAuth state");
  await page.goto(`/api/auth/callback/github?${new URLSearchParams({ code, state })}`);
}
