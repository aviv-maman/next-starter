import { deepStrictEqual, equal, ok } from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import {
  type APIResponse,
  type Browser,
  chromium,
  expect,
  type Locator,
  type Page,
  type Response,
  type Route,
  webkit,
} from "@playwright/test";
import messages from "../../messages/en.json" with { type: "json" };
import shared from "../../messages/en-shared.json" with { type: "json" };
import { skipToMain } from "../accessibility.ts";
import { browserURL } from "../env.ts";
import { startPostgres } from "../postgres.ts";
import { application, signInDirectly } from "./setup.ts";

const origin = browserURL(false);
const githubSignIn = messages.Home.signIn.replace("{provider}", "GitHub");
const signIn = "/api/auth/sign-in/social";
const signOut = "/api/auth/sign-out";
const callback = "/api/auth/callback/github";
const sessionURL = `${origin}/api/auth/get-session`;
const ageSession = `UPDATE session SET created_at = created_at - interval '2 days',
  updated_at = updated_at - interval '2 days', expires_at = expires_at - interval '2 days'
  WHERE expires_at > CURRENT_TIMESTAMP AT TIME ZONE 'UTC'`;

function displayName(page: Page): Locator {
  return page.getByRole("textbox", { name: messages.Account.name });
}

function currentSignIn(page: Page): Locator {
  return page.getByRole("region", { name: messages.Account.session }).locator("time");
}

async function checkSessionTabs(browser: Browser, ip: string, homeURL = "/en"): Promise<void> {
  await using context = await browser.newContext({
    baseURL: origin,
    extraHTTPHeaders: { "x-forwarded-for": ip },
  });
  const home = await context.newPage();
  const [initial] = await Promise.all([home.waitForResponse(sessionURL), home.goto(homeURL)]);
  ok((await initial.json()) === null);
  const signInButton = home.getByRole("button", { name: githubSignIn });
  await expect(signInButton).toBeVisible();
  const first = await context.newPage();
  await checkBrowserSession(first, () => signInDirectly(first, "alex"));
  await expect(home.getByRole("link", { name: messages.Account.title })).toBeVisible();
  await expect(home).toHaveURL("/en");
  await expect(signInButton).toHaveCount(0);
  await expect(home.getByText(messages.Home.switchFailed)).toHaveCount(0);

  const signedIn = currentSignIn(first);
  const previous = await signedIn.getAttribute("datetime");
  ok(previous);
  await checkBrowserSession(home, () => signInDirectly(home, "alex"));
  const current = await currentSignIn(home).getAttribute("datetime");
  ok(current && current !== previous);
  await expect(signedIn).toHaveAttribute("datetime", current);
  await expect(signedIn).toHaveText(await currentSignIn(home).innerText());
  await home.close();

  const second = await checkAccountSwitch(first);
  await checkBrowserSession(first, () => first.goto("/en/account"));
  await expect(displayName(first)).toHaveValue("Sam");
  await first.bringToFront();
  await first.getByRole("button", { exact: true, name: messages.Account.signOut }).click();
  await expect(first).toHaveURL("/en");
  await second.bringToFront();
  await expect(second).toHaveURL("/en");
  await expect(second.getByRole("button", { name: githubSignIn })).toBeVisible();
}

async function holdSignInRequest(page: Page, url: string, other: Page): Promise<Route> {
  let held: Route | undefined;
  await page.route(
    (request) => request.origin + request.pathname === url,
    (route) => {
      held = route;
    },
    { times: 1 },
  );
  await checkBrowserSession(other, () => signInDirectly(other, "alex"));
  await expect.poll(() => held !== undefined).toBe(true);
  ok(held);

  return held;
}

async function checkDelayedSessionRead(browser: Browser): Promise<void> {
  await using context = await browser.newContext({
    baseURL: origin,
    extraHTTPHeaders: { "x-forwarded-for": "192.0.2.7" },
  });
  const page = await context.newPage();
  await checkBrowserSession(page, () => signInDirectly(page, "alex"));
  await checkBrowserSession(page, () => page.goto("/en"));
  const other = await context.newPage();

  // Navigate with the first sign-in still cached and the second already on the server.
  const check = await holdSignInRequest(page, sessionURL, other);
  const second = await currentSignIn(other).getAttribute("datetime");
  ok(second);
  const link = page.getByRole("link", { name: messages.Account.title });
  await link.click();
  const time = currentSignIn(page);
  await expect(time).toHaveAttribute("datetime", second);

  // Better Auth cancels the superseded browser check when the third sign-in starts a new one.
  const [cancelled, latest] = await Promise.all([
    page.waitForEvent("requestfailed", {
      predicate: (request) => request === check.request(),
      timeout: 10_000,
    }),
    page.waitForResponse(sessionURL),
    checkBrowserSession(other, () => signInDirectly(other, "alex")),
  ]);
  expect(cancelled.failure()?.errorText).toMatch(/aborted|cancelled/i);
  const third = await currentSignIn(other).getAttribute("datetime");
  ok(third && third !== second);
  equal((await latest.json()).session.createdAt, third);
  await expect(time).toHaveAttribute("datetime", third);

  // Losing the cookie produces no notification. Cached data must not keep redirecting home.
  await checkBrowserSession(page, () => page.goto("/en"));
  await context.clearCookies();
  let visits = 0;
  await page.route(
    (url) => url.pathname === "/en",
    (route) => {
      visits++;
      return visits <= 2 ? route.continue() : route.abort();
    },
  );
  await link.click();
  await expect(page.getByRole("button", { name: githubSignIn })).toBeVisible();
  await expect(page).toHaveURL("/en");
  ok(visits <= 2, "Expected only the server redirect and at most one client navigation");
}

async function checkOverlappingSignIns(browser: Browser): Promise<void> {
  await using context = await browser.newContext({
    baseURL: origin,
    extraHTTPHeaders: { "x-forwarded-for": "192.0.2.6" },
  });
  const account = await context.newPage();
  await checkBrowserSession(account, () => signInDirectly(account, "alex"));
  const home = await context.newPage();
  await checkBrowserSession(home, () => home.goto("/en?error=SESSION_CREATION_FAILED"));
  const failure = home.getByText(messages.Home.switchFailed);
  await expect(failure).toBeVisible();

  // Fetch the second sign-in's account page, but hold it until this tab sees the third sign-in.
  const other = await context.newPage();
  const refresh = await holdSignInRequest(account, `${origin}/en/account`, other);
  const delayed = await refresh.fetch();
  const second = await currentSignIn(other).getAttribute("datetime");
  ok(second && (await delayed.text()).includes(second));

  // Only the effect that observed the third sign-in can request this next refresh.
  const [latest, nextRefresh] = await Promise.all([
    account.waitForResponse(sessionURL),
    holdSignInRequest(account, `${origin}/en/account`, other),
  ]);
  const third = await currentSignIn(other).getAttribute("datetime");
  ok(third && third !== second);
  equal((await latest.json()).session.createdAt, third);
  await refresh.fulfill({ response: delayed });
  await nextRefresh.continue();
  await expect(currentSignIn(account)).toHaveAttribute("datetime", third);
  await expect(home).toHaveURL("/en");
  await expect(failure).toHaveCount(0);
}

async function checkSessionResponse(response: Response, needsRefresh: boolean): Promise<void> {
  equal(response.status(), 200);
  equal(await response.headerValue("cache-control"), "no-store");
  const body = await response.json();
  ok(body !== null, "Expected a signed-in session");
  // Compare only keys so a regression cannot print a token in CI.
  deepStrictEqual(Object.keys(body).sort(), ["needsRefresh", "session", "user"]);
  deepStrictEqual(Object.keys(body.user), ["id"]);
  deepStrictEqual(Object.keys(body.session).sort(), ["createdAt", "expiresAt"]);
  equal(body.needsRefresh, needsRefresh);
}

async function checkBrowserSession(page: Page, navigate: () => Promise<unknown>): Promise<void> {
  // Ignore history updates and requests from the outgoing page before the new document commits.
  const main = page.mainFrame();
  const timeout = 10_000;
  const [request] = await Promise.all([
    page
      .waitForResponse(
        (res) => res.request().isNavigationRequest() && res.frame() === main && res.ok(),
        { timeout },
      )
      .then((res) =>
        page.waitForEvent("framenavigated", {
          predicate: (frame) => frame === main && frame.url() === res.url(),
          timeout,
        }),
      )
      .then(() => page.waitForRequest(sessionURL, { timeout })),
    navigate(),
  ]);
  equal(request.method(), "GET");
  const response = await request.response();
  ok(response);
  await checkSessionResponse(response, false);
}

async function checkAccountSwitch(first: Page): Promise<Page> {
  const second = await first.context().newPage();
  await checkBrowserSession(second, () => signInDirectly(second, "sam"));
  await expect(displayName(second)).toHaveValue("Sam");
  await expect(first).toHaveURL("/en");
  await expect(displayName(first)).toHaveCount(0);

  return second;
}

async function deliverLateCheck(page: Page, response: APIResponse): Promise<void> {
  equal(response.status(), 200);
  await page.route(sessionURL, (route) => route.fulfill({ response }), { times: 1 });
  ok(await page.evaluate(async (url) => (await fetch(url)).ok, sessionURL));
  await page.reload();
  await expect(displayName(page)).toHaveValue("Sam");
  ok(!response.headers()["set-cookie"], "A delayed GET must not change the current cookie");
}

test("GitHub OAuth, session lifecycle and registration policy", async (t) => {
  await using resources = new AsyncDisposableStack();
  const { query, runtime } = await startPostgres(resources);
  const start = application().createServer(runtime);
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
    await page.goto("/en/account");
    await expect(page).toHaveURL("/en");
    await expect(page.getByLabel(messages.Home.invitationCode)).toHaveCount(0);
    await expect(page.getByRole("button", { name: /Google/ })).toHaveCount(0);
    equal((await request.get("/api/auth/callback/google")).status(), 404);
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
    const button = page.getByRole("button", { name: githubSignIn });
    await button.click();
    await expect(page.getByRole("status")).toHaveText(messages.Home.cancelled);
    equal(query('SELECT count(*) FROM "user"'), "0");

    cancel = false;
    await checkBrowserSession(page, () => button.click());
    await expect(account).toBeVisible();
    await expect(displayName(page)).toHaveValue("Alex");
    await expect(
      page.getByText("alexander.reallylongaddress.for.testing.reflow@example.com"),
    ).toBeVisible();
    ok(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= document.documentElement.clientWidth,
      ),
      "The account page must fit a 320px viewport even with a long email",
    );
    userId = query('SELECT id FROM "user"');
    ok(userId);
    await expect(page.locator("code")).toHaveText(userId);
    equal(query("SELECT access_token <> 'alex' FROM account"), "t");

    query(ageSession);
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
    equal(query("SELECT expires_at > created_at + interval '8 days' FROM session"), "t");

    const cookies = await context.cookies();
    const token = cookies.find((cookie) => cookie.name.endsWith("session_token"));
    ok(token?.httpOnly);
    const crossOrigin = await request.post(signOut, {
      headers: { origin: "https://untrusted.example" },
    });
    equal(crossOrigin.status(), 403);
    await page.goto("/en");
    await skipToMain(page);
    await page.keyboard.press("Tab");
    await expect(page.getByRole("link", { name: messages.Account.title })).toBeFocused();
    await page.keyboard.press("Enter");
    await expect(account).toBeVisible();
    const logout = page.getByRole("button", { exact: true, name: messages.Account.signOut });
    query("REVOKE DELETE ON session FROM starter_app");
    try {
      const [denied] = await Promise.all([page.waitForResponse(origin + signOut), logout.click()]);
      equal(denied.status(), 503);
      ok(!(await denied.headerValue("set-cookie")));
      await expect(page.getByText(messages.Account.failed)).toBeVisible();
      equal(query("SELECT count(*) FROM session"), "1");
      // Neither session renewal nor a failed sign-out adds activity.
      equal(query("SELECT action FROM security_event"), "signIn");
      await page.reload();
      await expect(account).toBeVisible();
    } finally {
      query("GRANT DELETE ON session TO starter_app");
    }
    await logout.click();
    await expect(button).toBeVisible();
    ok(!(await context.cookies()).some((item) => item.name === token.name));
    equal(query("SELECT count(*) FROM session"), "0");
    await context.addCookies(cookies);
    revoked = await request.get(sessionURL);
    ok((await revoked.json()) === null);
    await page.goto("/en/account");
    await expect(page).toHaveURL("/en");
    await context.clearCookies();

    equal((await request.get("/api/auth/list-sessions")).status(), 404);
    for (const path of [
      "sign-up/email",
      "sign-in/email",
      "sign-in/email-otp",
      "email-otp/send-verification-otp",
      "email-otp/verify-email",
      "link-social",
      "update-user",
      "delete-user",
      "revoke-session",
      "revoke-sessions",
      "revoke-other-sessions",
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
    await expect(page.getByRole("status")).toHaveText(
      mode === "invitation" ? messages.Home.invitationRequired : messages.Home.registrationDisabled,
    );
    const field = page.getByLabel(messages.Home.invitationCode);
    if (mode === "invitation") {
      await expect(field).toBeFocused();
      await expect(field).toHaveAttribute("aria-invalid", "true");
      await expect(field).toHaveAccessibleDescription(
        `${messages.Home.invitationHint} ${messages.Home.invitationRequired}`,
      );
    } else {
      await expect(field).toHaveCount(0);
    }
    equal(query('SELECT count(*) FROM "user"'), "1");

    await checkBrowserSession(page, () => signInDirectly(page, "alex"));
    await expect(account).toBeVisible();
    await expect(page.locator("code")).toHaveText(userId);
    if (mode === "invitation") {
      // Revoke between the Server Component read and the browser's renewal.
      query(ageSession);
      await page.route(sessionURL, (route) => {
        if (route.request().method() === "POST") query("DELETE FROM session");

        return route.continue();
      });
    } else {
      query("REVOKE DELETE ON session FROM starter_app");
      try {
        await checkBrowserSession(page, () => signInDirectly(page, "alex"));
        await expect(page).toHaveURL("/en?error=SESSION_CREATION_FAILED");
        await expect(page.getByText(messages.Home.switchFailed)).toBeVisible();
        equal(query("SELECT count(*) FROM session"), "1");
      } finally {
        query("GRANT DELETE ON session TO starter_app");
      }
      await checkBrowserSession(page, () => page.goto("/en/account"));
      await expect(page.locator("code")).toHaveText(userId);
      query("UPDATE session SET expires_at = created_at - interval '1 minute'");
    }
    await page.reload();
    await expect(page).toHaveURL("/en");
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
    const originalId = query(activeSessions);
    ok(originalId);
    equal(query(samRegistration), "");
    query("REVOKE INSERT ON session FROM starter_app");
    try {
      await checkBrowserSession(page, () => signInDirectly(page, "sam"));
      await expect(page).toHaveURL("/en?error=SESSION_CREATION_FAILED");
      await expect(page.getByText(messages.Home.switchFailed)).toBeVisible();
      equal(query(activeSessions), originalId);
    } finally {
      query("GRANT INSERT ON session TO starter_app");
    }
  }

  const samId = query(samRegistration);
  ok(samId, "Sam's GitHub registration must survive a failed session insert");
  // Each GitHub ID belongs to the opposite user at a second provider.
  equal(
    query(
      `INSERT INTO account (id, provider_id, account_id, user_id, updated_at)
       SELECT 'other-' || a.id, 'other', a.account_id, u.id, now()
       FROM account AS a JOIN "user" AS u ON u.id <> a.user_id
       WHERE a.provider_id = 'github'`,
    ),
    "INSERT 0 2",
  );
  await using server = new AsyncDisposableStack();
  await start(server, "closed");
  await checkBrowserSession(page, () => page.goto("/en/account"));
  await expect(displayName(page)).toHaveValue("Alex");
  query(ageSession);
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
  await page.goto("/en/account");
  await expect(page).toHaveURL("/en");
  await context.addCookies(current);

  // Clean up the expired row from closed mode, preserving both browsers' active sessions.
  const cleanup = readFileSync(
    new URL("../../scripts/cleanup-sessions.sql", import.meta.url),
    "utf8",
  );
  equal(query("SELECT count(*) FROM session"), "3");
  query(`SET ROLE starter_app; SET TIME ZONE 'America/Los_Angeles';\n${cleanup}`);
  equal(query("SELECT count(*) FROM session"), "2");
  await page.goto("/en/account");
  await expect(displayName(page)).toHaveValue("Sam");
  await independent.reload();
  await expect(displayName(independent)).toHaveValue("Alex");
  await checkSessionTabs(browser, "192.0.2.4", "/en?error=access_denied");
  await checkOverlappingSignIns(browser);
  await checkDelayedSessionRead(browser);
  await using webkitBrowser = await webkit.launch();
  await checkSessionTabs(webkitBrowser, "192.0.2.5");

  const labels = messages.Account;
  // One supplementary character occupies two UTF-16 units but one Unicode code point.
  const nameAtLimit = `𠮷${"a".repeat(98)}Z`;
  const savedName = (id: string): string => query(`SELECT name FROM "user" WHERE id = '${id}'`);
  await t.test("a stale account form cannot rename the next signed-in user", async () => {
    // Keep Sam's form open while the other tab signs in as Alex.
    await page.route(sessionURL, (route) => route.abort());
    await displayName(page).fill("Sam's draft");
    const other = await context.newPage();
    await other.setExtraHTTPHeaders({ "x-forwarded-for": "192.0.2.8" });
    await checkBrowserSession(other, () => signInDirectly(other, "alex"));
    await expect(displayName(other)).toHaveValue("Alex");
    await page.getByRole("button", { name: labels.save }).click();
    await expect(page).toHaveURL("/en");
    equal(savedName(userId), "Alex");
    equal(savedName(samId), "Sam");
  });

  await t.test(
    "display names survive validation, a failed save and a new GitHub sign-in",
    async () => {
      const name = displayName(independent);
      const save = independent.getByRole("button", { name: labels.save });
      const status = (text: string) => independent.getByRole("status").filter({ hasText: text });
      const submitted = (): Promise<Response> =>
        independent.waitForResponse(
          (r) => r.url() === `${origin}/en/account` && r.request().method() === "POST",
          { timeout: 10_000 },
        );
      await name.fill("   ");
      await save.click();
      await expect(name).toBeFocused();
      await expect(name).toHaveAttribute("aria-invalid", "true");
      await expect(name).toHaveAccessibleDescription(labels.invalidName);
      await name.fill(`${nameAtLimit}!`);
      await expect(status(labels.invalidName)).toHaveCount(0);
      await save.click();
      await expect(status(labels.invalidName)).toBeVisible();
      await expect(name).toHaveValue(`${nameAtLimit}!`);
      equal(savedName(userId), "Alex");

      const draft = "  רוני O’Neil  ";
      await name.fill(draft);
      for (const privilege of ["SELECT ON session", 'UPDATE ON "user"']) {
        query(`REVOKE ${privilege} FROM starter_app`);
        try {
          await Promise.all([submitted(), save.click()]);
          await expect(status(labels.nameFailed)).toBeVisible();
          await expect(name).toHaveValue(draft);
          equal(savedName(userId), "Alex");
        } finally {
          query(`GRANT ${privilege} TO starter_app`);
        }
      }

      let held: Route | undefined;
      await independent.route(
        `${origin}/en/account`,
        (route) => {
          held = route;
        },
        { times: 1 },
      );
      await name.press("Enter");
      await expect.poll(() => Boolean(held)).toBe(true);
      ok(held);
      await expect(status(labels.saving)).toBeVisible();
      await expect(save).toBeDisabled();
      await expect(name).not.toBeEditable();
      const [response] = await Promise.all([submitted(), held.continue()]);
      ok(!(await response.headerValue("set-cookie")));
      await expect(status(labels.nameSaved)).toBeVisible();
      await expect(name).toHaveValue(draft.trim());
      equal(savedName(userId), draft.trim());
      await checkBrowserSession(independent, () => signInDirectly(independent, "alex"));
      await expect(name).toHaveValue(draft.trim());
      await expect(independent.locator("code")).toHaveText(userId);

      await name.fill(nameAtLimit);
      await save.click();
      await expect(status(labels.nameSaved)).toBeVisible();
      await expect(name).toHaveValue(nameAtLimit);
      equal(savedName(userId), nameAtLimit);
    },
  );

  await t.test("a native submission renders the saved name without JavaScript", async () => {
    await using native = await browser.newContext({
      baseURL: origin,
      extraHTTPHeaders: { "x-forwarded-for": "192.0.2.9" },
      javaScriptEnabled: false,
    });
    const profile = await native.newPage();
    await signInDirectly(profile, "sam");
    const save = profile.getByRole("button", { name: labels.save });
    await displayName(profile).fill(`${nameAtLimit}!`);
    await save.click({ timeout: 10_000 });
    await expect(profile.getByText(labels.invalidName)).toBeVisible();
    await expect(displayName(profile)).toHaveValue(`${nameAtLimit}!`);
    equal(savedName(samId), "Sam");

    await displayName(profile).fill(nameAtLimit);
    await save.click({ timeout: 10_000 });
    await expect(profile.getByText(labels.nameSaved)).toBeVisible();
    await expect(displayName(profile)).toHaveValue(nameAtLimit);
    equal(savedName(samId), nameAtLimit);
  });

  await t.test(
    "a native session read failure hides the profile and offers a safe retry",
    async () => {
      await using native = await browser.newContext({
        baseURL: origin,
        extraHTTPHeaders: { "x-forwarded-for": "192.0.2.10" },
        javaScriptEnabled: false,
      });
      const profile = await native.newPage();
      await signInDirectly(profile, "sam");
      const original = savedName(samId);
      await displayName(profile).fill("Unsaved name");
      query("REVOKE SELECT ON session FROM starter_app");
      try {
        const [response] = await Promise.all([
          profile.waitForResponse((r) => r.request().method() === "POST"),
          profile.getByRole("button", { name: labels.save }).click({ timeout: 10_000 }),
        ]);
        equal(response.status(), 200);
        await expect(profile.getByText(labels.unavailable)).toBeVisible();
        await expect(displayName(profile)).toHaveCount(0);
        const html = await response.text();
        ok(!html.includes(samId) && !html.includes("sam@example.com") && !html.includes(original));
      } finally {
        query("GRANT SELECT ON session TO starter_app");
      }
      await profile.getByRole("link", { name: shared.Errors.retry }).click();
      await expect(displayName(profile)).toHaveValue(original);
      equal(savedName(samId), original);
    },
  );

  await t.test("an expired session cannot save a display name", async () => {
    await independent.goto("/en/account");
    const original = savedName(userId);
    await displayName(independent).fill("Expired draft");
    query("UPDATE session SET expires_at = created_at - interval '1 minute'");
    await independent.getByRole("button", { name: labels.save }).click();
    await expect(independent).toHaveURL("/en");
    equal(savedName(userId), original);
  });
});
