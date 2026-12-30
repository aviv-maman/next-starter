import { after, before } from "node:test";
import type { Page } from "@playwright/test";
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

export async function signInDirectly(page: Page, code: "alex" | "sam"): Promise<void> {
  const response = await page.request.post("/api/auth/sign-in/social", {
    data: { callbackURL: "/account", provider: "github", requestSignUp: true },
    headers: { origin: browserURL(false) },
  });
  if (response.status() !== 200) throw new Error(`Sign-in returned ${response.status()}`);
  const state = new URL((await response.json()).url).searchParams.get("state");
  if (!state) throw new Error("Missing OAuth state");
  await page.goto(`/api/auth/callback/github?${new URLSearchParams({ code, state })}`);
}
