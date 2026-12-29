import { deepStrictEqual, equal, ok } from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import {
  type APIResponse,
  chromium,
  expect,
  type Page,
  type Response,
  webkit,
} from "@playwright/test";
import messages from "../messages/en.json" with { type: "json" };
import { buildApplication } from "./browser-setup.ts";
import { browserURL } from "./env.ts";
import { startPostgres } from "./postgres.ts";

const origin = browserURL(false);
const signIn = "/api/auth/sign-in/social";
const signOut = "/api/auth/sign-out";
const callback = "/api/auth/callback/github";
const sessionURL = `${origin}/api/auth/get-session`;
const ageSession = `UPDATE session SET created_at = created_at - interval '2 days',
  updated_at = updated_at - interval '2 days', expires_at = expires_at - interval '2 days'
  WHERE expires_at > CURRENT_TIMESTAMP AT TIME ZONE 'UTC'`;

async function signInDirectly(page: Page, code: "alex" | "sam"): Promise<void> {
  const response = await page.request.post(signIn, {
    data: { callbackURL: "/account", provider: "github", requestSignUp: true },
    headers: { origin },
  });
  equal(response.status(), 200);
  const state = new URL((await response.json()).url).searchParams.get("state");
  ok(state);
  await page.goto(`${callback}?${new URLSearchParams({ code, state })}`);
}

async function checkWebKitTabs(): Promise<void> {
  await using browser = await webkit.launch();
  const context = await browser.newContext({
    baseURL: origin,
    extraHTTPHeaders: { "x-forwarded-for": "192.0.2.4" },
  });
  const first = await context.newPage();
  await checkBrowserSession(first, () => signInDirectly(first, "alex"));
  const second = await checkAccountSwitch(first);
  await checkBrowserSession(first, () => first.goto("/account"));
  await expect(first.getByText("Sam", { exact: true })).toBeVisible();
  await first.bringToFront();
  await first.getByRole("button", { name: messages.Account.signOut }).click();
  await expect(first).toHaveURL("/");
  await second.bringToFront();
  await expect(second).toHaveURL("/");
  await expect(second.getByRole("button", { name: messages.Home.signIn })).toBeVisible();
}

async function checkSessionResponse(response: Response, needsRefresh: boolean): Promise<void> {
  equal(response.status(), 200);
  equal(await response.headerValue("cache-control"), "no-store");
  const body = await response.json();
  // Compare only keys so a regression cannot print a token in CI.
  deepStrictEqual(Object.keys(body).sort(), ["needsRefresh", "session", "user"]);
  deepStrictEqual(Object.keys(body.user), ["id"]);
  deepStrictEqual(Object.keys(body.session), ["expiresAt"]);
  equal(body.needsRefresh, needsRefresh);
}

async function checkBrowserSession(page: Page, navigate: () => Promise<unknown>): Promise<void> {
  const [response] = await Promise.all([
    page.waitForResponse(sessionURL, { timeout: 10_000 }),
    navigate(),
  ]);
  equal(response.request().method(), "GET");
  await checkSessionResponse(response, false);
}

async function checkAccountSwitch(first: Page): Promise<Page> {
  const second = await first.context().newPage();
  await checkBrowserSession(second, () => signInDirectly(second, "sam"));
  await expect(second.getByText("Sam", { exact: true })).toBeVisible();
  await expect(first).toHaveURL("/");
  await expect(first.getByText("Alex", { exact: true })).toHaveCount(0);

  return second;
}

async function deliverLateCheck(page: Page, response: APIResponse): Promise<void> {
  equal(response.status(), 200);
  await page.route(sessionURL, (route) => route.fulfill({ response }), { times: 1 });
  ok(await page.evaluate(async (url) => (await fetch(url)).ok, sessionURL));
  await page.reload();
  await expect(page.getByText("Sam", { exact: true })).toBeVisible();
  ok(!response.headers()["set-cookie"], "A delayed GET must not change the current cookie");
}

test("GitHub OAuth, session lifecycle and registration policy", async () => {
  await using resources = new AsyncDisposableStack();
  const { runtime, sql } = await startPostgres(resources);
  const start = await buildApplication(false, resources, runtime);
  await using browser = await chromium.launch();
  const context = await browser.newContext({
    baseURL: origin,
    viewport: { height: 640, width: 320 },
  });
  const page = await context.newPage();
  const request = context.request;
  const account = page.getByRole("heading", { level: 1, name: messages.Account.title });
  let userId: string;
  let revoked: APIResponse;

  {
    await using server = new AsyncDisposableStack();
    await start(server, "open");
    await page.goto("/account");
    await expect(page).toHaveURL("/");
    let cancel = true;
    await page.route("https://github.com/login/oauth/authorize**", async (route) => {
      const params = new URL(route.request().url()).searchParams;
      equal(params.get("redirect_uri"), `${origin}${callback}`);
      equal(params.get("scope"), "user:email");
      const state = params.get("state");
      ok(state);
      const location = new URL(callback, origin);
      location.searchParams.set("state", state);
      if (cancel) location.searchParams.set("error", "access_denied");
      else location.searchParams.set("code", "alex");
      await route.fulfill({ headers: { location: location.href }, status: 302 });
    });
    const button = page.getByRole("button", { name: messages.Home.signIn });
    await button.click();
    await expect(page.getByRole("status")).toHaveText(messages.Home.cancelled);
    equal(sql("starter", 'SELECT count(*) FROM "user"'), "0");

    cancel = false;
    await checkBrowserSession(page, () => button.click());
    await expect(account).toBeVisible();
    await expect(page.getByText("Alex", { exact: true })).toBeVisible();
    await expect(
      page.getByText("alexander.reallylongaddress.for.testing.reflow@example.com"),
    ).toBeVisible();
    ok(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= document.documentElement.clientWidth,
      ),
      "The account page must fit a 320px viewport even with a long email",
    );
    userId = sql("starter", 'SELECT id FROM "user"');
    ok(userId);
    await expect(page.locator("code")).toHaveText(userId);
    equal(sql("starter", "SELECT access_token <> 'alex' FROM account"), "t");

    sql("starter", ageSession);
    for (const failure of ["unavailable", "offline"]) {
      await page.route(sessionURL, (route) => {
        if (route.request().method() === "GET") return route.continue();
        if (failure === "offline") return route.abort();

        return route.fulfill({ json: {}, status: 503 });
      });
      await page.reload();
      await expect(page.getByText(messages.Auth.sessionError)).toBeVisible();
      await expect(account).toBeVisible();
      await page.unroute(sessionURL);
    }

    const [read, renewal] = await Promise.all([
      page.waitForResponse(sessionURL, { timeout: 10_000 }),
      page.waitForResponse(
        (response) => response.url() === sessionURL && response.request().method() === "POST",
        { timeout: 10_000 },
      ),
      page.reload(),
    ]);
    await checkSessionResponse(read, true);
    await checkSessionResponse(renewal, false);
    ok(await renewal.headerValue("set-cookie"));
    equal(sql("starter", "SELECT expires_at > created_at + interval '8 days' FROM session"), "t");

    const cookies = await context.cookies();
    const token = cookies.find((cookie) => cookie.name.endsWith("session_token"));
    ok(token?.httpOnly);
    const crossOrigin = await request.post(signOut, {
      headers: { origin: "https://untrusted.example" },
    });
    equal(crossOrigin.status(), 403);
    await page.goto("/");
    await page.keyboard.press("Tab");
    await expect(page.getByRole("link", { name: messages.Account.title })).toBeFocused();
    await page.keyboard.press("Enter");
    await expect(account).toBeVisible();
    const logout = page.getByRole("button", { name: messages.Account.signOut });
    sql("starter", "REVOKE DELETE ON session FROM starter_app");
    try {
      const [denied] = await Promise.all([page.waitForResponse(origin + signOut), logout.click()]);
      equal(denied.status(), 503);
      ok(!(await denied.headerValue("set-cookie")));
      await expect(page.getByText(messages.Account.failed)).toBeVisible();
      equal(sql("starter", "SELECT count(*) FROM session"), "1");
      await page.reload();
      await expect(account).toBeVisible();
    } finally {
      sql("starter", "GRANT DELETE ON session TO starter_app");
    }
    await logout.click();
    await expect(button).toBeVisible();
    ok(!(await context.cookies()).some((item) => item.name === token.name));
    equal(sql("starter", "SELECT count(*) FROM session"), "0");
    await context.addCookies(cookies);
    revoked = await request.get(sessionURL);
    ok((await revoked.json()) === null);
    await page.goto("/account");
    await expect(page).toHaveURL("/");
    await context.clearCookies();

    for (const path of [
      "sign-up/email",
      "sign-in/email",
      "link-social",
      "update-user",
      "delete-user",
      "revoke-session",
    ]) {
      equal((await request.post(`/api/auth/${path}`)).status(), 404);
    }
    const headers = { origin, "x-forwarded-for": "192.0.2.1" };
    const data = { provider: "github" };
    const expanded = await request.post(signIn, { data: { ...data, scopes: ["repo"] }, headers });
    equal(expanded.status(), 400);
    const external = await request.post(signIn, {
      data: { ...data, callbackURL: "https://untrusted.example" },
      headers,
    });
    equal(external.status(), 403);
    for (const expected of [200, 200, 200, 429]) {
      const result = await request.post(signIn, {
        data,
        headers: { origin, "x-forwarded-for": "192.0.2.2" },
      });
      equal(result.status(), expected);
    }
  }

  for (const mode of ["invitation", "closed"] as const) {
    await using server = new AsyncDisposableStack();
    await start(server, mode);
    await context.clearCookies();
    await signInDirectly(page, "sam");
    await expect(page.getByRole("status")).toHaveText(messages.Home.registrationDisabled);
    equal(sql("starter", 'SELECT count(*) FROM "user"'), "1");

    await checkBrowserSession(page, () => signInDirectly(page, "alex"));
    await expect(account).toBeVisible();
    await expect(page.locator("code")).toHaveText(userId);
    if (mode === "invitation") {
      // Revoke between the Server Component read and the browser's renewal.
      sql("starter", ageSession);
      await page.route(sessionURL, (route) => {
        if (route.request().method() === "POST") sql("starter", "DELETE FROM session");

        return route.continue();
      });
    } else {
      sql("starter", "REVOKE DELETE ON session FROM starter_app");
      try {
        await checkBrowserSession(page, () => signInDirectly(page, "alex"));
        await expect(page).toHaveURL("/?error=SESSION_CREATION_FAILED");
        await expect(page.getByText(messages.Home.switchFailed)).toBeVisible();
        equal(sql("starter", "SELECT count(*) FROM session"), "1");
      } finally {
        sql("starter", "GRANT DELETE ON session TO starter_app");
      }
      await checkBrowserSession(page, () => page.goto("/account"));
      await expect(page.locator("code")).toHaveText(userId);
      sql("starter", "UPDATE session SET expires_at = created_at - interval '1 minute'");
    }
    await page.reload();
    await expect(page).toHaveURL("/");
    await page.unroute(sessionURL);
  }

  const samRegistration = `SELECT u.id FROM "user" AS u
    JOIN account AS a ON a.user_id = u.id
    WHERE u.email = 'sam@example.com' AND a.provider_id = 'github'`;
  let expired: APIResponse;
  {
    await using server = new AsyncDisposableStack();
    await start(server, "open");
    ok((await context.cookies()).some((cookie) => cookie.name.endsWith("session_token")));
    expired = await request.get(sessionURL);
    ok((await expired.json()) === null);
    await checkBrowserSession(page, () => signInDirectly(page, "alex"));
    const activeSessions =
      "SELECT id FROM session WHERE expires_at > CURRENT_TIMESTAMP AT TIME ZONE 'UTC'";
    const originalId = sql("starter", activeSessions);
    ok(originalId);
    equal(sql("starter", samRegistration), "");
    sql("starter", "REVOKE INSERT ON session FROM starter_app");
    try {
      await checkBrowserSession(page, () => signInDirectly(page, "sam"));
      await expect(page).toHaveURL("/?error=SESSION_CREATION_FAILED");
      await expect(page.getByText(messages.Home.switchFailed)).toBeVisible();
      equal(sql("starter", activeSessions), originalId);
    } finally {
      sql("starter", "GRANT INSERT ON session TO starter_app");
    }
  }

  const samId = sql("starter", samRegistration);
  ok(samId, "Sam's GitHub registration must survive a failed session insert");
  await using server = new AsyncDisposableStack();
  await start(server, "closed");
  await checkBrowserSession(page, () => page.goto("/account"));
  await expect(page.getByText("Alex", { exact: true })).toBeVisible();
  sql("starter", ageSession);
  const renewal = await request.post(sessionURL, { headers: { origin } });
  equal(renewal.status(), 200);
  ok(renewal.headers()["set-cookie"]);
  const previous = await context.cookies();
  const independent = await browser.newPage({
    baseURL: origin,
    extraHTTPHeaders: { "x-forwarded-for": "192.0.2.3" },
  });
  await checkBrowserSession(independent, () => signInDirectly(independent, "sam"));
  await expect(independent.locator("code")).toHaveText(samId);
  await checkBrowserSession(independent, () => signInDirectly(independent, "alex"));
  const valid = await request.get(sessionURL);
  ok(await valid.json());
  const second = await checkAccountSwitch(page);
  for (const response of [valid, revoked, expired]) await deliverLateCheck(second, response);
  await second.close();

  // A late renewal POST can deliver the old cookie before Sam's page has loaded.
  const current = await context.cookies();
  await context.addCookies(previous);
  await page.goto("/account");
  await expect(page).toHaveURL("/");
  await context.addCookies(current);

  // Clean up the expired row from closed mode, preserving both browsers' active sessions.
  const cleanup = readFileSync(new URL("../scripts/cleanup-sessions.sql", import.meta.url), "utf8");
  equal(sql("starter", "SELECT count(*) FROM session"), "3");
  sql("starter", `SET ROLE starter_app; SET TIME ZONE 'America/Los_Angeles';\n${cleanup}`);
  equal(sql("starter", "SELECT count(*) FROM session"), "2");
  await page.goto("/account");
  await expect(page.getByText("Sam", { exact: true })).toBeVisible();
  await independent.reload();
  await expect(independent.getByText("Alex", { exact: true })).toBeVisible();
  await checkWebKitTabs();
});
