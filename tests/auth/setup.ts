import { after, before } from "node:test";
import type { Locator, Page } from "@playwright/test";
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
