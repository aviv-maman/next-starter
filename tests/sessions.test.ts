import { equal, ok } from "node:assert/strict";
import { test } from "node:test";
import { chromium, expect, firefox, type Page, webkit } from "@playwright/test";
import messages from "../messages/en.json" with { type: "json" };
import { buildApplication, signInDirectly } from "./browser-setup.ts";
import { browserURL } from "./env.ts";
import { startPostgres } from "./postgres.ts";

const baseURL = browserURL(false);
const labels = messages.Account;
const others = (page: Page) => page.getByRole("region", { name: labels.otherSessions });
const button = (page: Page, name: string) => page.getByRole("button", { exact: true, name });

test("personal session management", async (t) => {
  await using resources = new AsyncDisposableStack();
  const { runtime, sql } = await startPostgres(resources);
  const query = (statement: string): string => sql("starter", statement);
  const start = await buildApplication(false, resources, runtime);
  // Freeze the server clock for the exact freshness boundary and same-time sign-ins.
  await start(resources, "open", { clockLagMs: 10_000 });
  let address = 0;
  const options = () => ({
    baseURL,
    extraHTTPHeaders: { "x-forwarded-for": `192.0.2.${++address}` },
  });

  const engines = process.env.CI === "true" ? [chromium, webkit] : [chromium, webkit, firefox];
  for (const engine of engines) {
    await t.test(`${engine.name()} signs out one session and then all others`, async () => {
      await using browser = await engine.launch();
      query("DELETE FROM session");
      const first = await browser.newPage({ ...options(), userAgent: "Synthetic session browser" });
      const second = await browser.newPage(options());
      const sam = await browser.newPage(options());
      await signInDirectly(first, "alex");
      query("UPDATE session SET created_at = created_at - interval '1 hour'");
      await signInDirectly(second, "alex");
      await signInDirectly(sam, "sam");
      const profile = await browser.newPage({
        ...options(),
        viewport: { height: 640, width: 320 },
      });
      await signInDirectly(profile, "alex");
      const response = await profile.request.get("/account");
      equal(response.status(), 200);
      const html = await response.text();
      const secrets = query("SELECT token FROM session UNION SELECT ip_address FROM session");
      ok(!html.includes("Synthetic session browser"));
      ok(!secrets.split(/\s+/).some((value) => html.includes(value)), "Private session metadata");
      ok(await profile.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth));

      const list = others(profile);
      const feedback = list.getByRole("status");
      const draft = profile.getByRole("textbox", { name: labels.name });
      await draft.fill("Still editing");
      const rows = list.getByRole("group").filter({ hasText: labels.signedIn });
      await expect(rows).toHaveCount(2);
      const latest = rows.first();
      const confirm = latest.getByRole("checkbox");
      await expect(confirm).not.toBeChecked();
      await expect(confirm).toHaveJSProperty("required", true);
      await confirm.press("Space");
      await latest.getByRole("button", { name: labels.signOutSession }).press("Enter");
      await expect(feedback).toHaveText(labels.revoked);
      await expect(feedback).toBeFocused();
      await expect(rows).toHaveCount(1);
      await expect(draft).toHaveValue("Still editing");
      await expect(list.getByText(labels.nativeWarning)).toBeVisible();
      await second.reload();
      await expect(second).toHaveURL("/");
      await first.reload();
      await expect(first).toHaveURL("/account");

      await list.getByLabel(labels.confirmAll).check();
      await button(profile, labels.signOutAll).click();
      await expect(feedback).toHaveText(labels.revokedAll);
      await expect(list.getByText(labels.noOtherSessions)).toBeVisible();
      await expect(list.getByText(labels.nativeWarning)).toHaveCount(0);
      await expect(draft).toHaveValue("Still editing");
      await first.reload();
      await expect(first).toHaveURL("/");
      for (const retained of [profile, sam]) {
        await retained.reload();
        await expect(retained).toHaveURL("/account");
      }
      equal(query("SELECT count(*) FROM session"), "2");
    });

    await t.test(`${engine.name()} warns before sign-out while scripts are loading`, async () => {
      await using browser = await engine.launch();
      query("DELETE FROM session");
      await signInDirectly(await browser.newPage(options()), "alex");
      const profile = await browser.newPage(options());
      await signInDirectly(profile, "alex");

      // Keep scripting enabled so the browser hides noscript, but React cannot hydrate yet.
      const scripts = Promise.withResolvers<void>();
      let held = false;
      await profile.route("**/_next/static/**/*.js*", async (route) => {
        held = true;
        await scripts.promise;
        await route.continue();
      });
      try {
        await profile.reload({ waitUntil: "commit" });
        const list = others(profile);
        await profile.getByRole("textbox", { name: labels.name }).fill("Unsaved draft");
        await list.getByLabel(labels.confirmAll).check();
        await expect.poll(() => held).toBe(true);
        await expect(list.getByText(labels.nativeWarning)).toBeVisible();
        const [response] = await Promise.all([
          profile
            .waitForResponse(
              (r) => r.request().isNavigationRequest() && r.request().method() === "POST",
              { timeout: 10_000 },
            )
            .finally(scripts.resolve),
          button(profile, labels.signOutAll).click(),
        ]);
        equal(response.status(), 303);
        await expect(list.getByText(labels.noOtherSessions)).toBeVisible();
      } finally {
        scripts.resolve();
      }
    });

    await t.test(
      `${engine.name()} requires a new sign-in and confirmation at 24 hours`,
      async () => {
        await using browser = await engine.launch();
        query("DELETE FROM session");
        await signInDirectly(await browser.newPage(options()), "alex");
        const profile = await browser.newPage(options());
        await signInDirectly(profile, "alex");
        query(
          "UPDATE session SET created_at = created_at - interval '24 hours' + interval '1 millisecond'",
        );
        await Promise.all([
          profile.waitForResponse(`${baseURL}/api/auth/get-session`),
          profile.reload(),
        ]);
        const list = others(profile);
        const draft = profile.getByRole("textbox", { name: labels.name });
        const name = `Saved before GitHub in ${engine.name()}`;
        await draft.fill(name);
        await list.getByLabel(labels.confirmAll).check();
        query("UPDATE session SET created_at = created_at - interval '1 millisecond'");
        await button(profile, labels.signOutAll).click();
        await expect(list.getByText(labels.recentSignIn)).toBeVisible();
        await expect(list.getByRole("checkbox")).toHaveCount(0);
        await expect(button(profile, labels.signOut)).toBeEnabled();
        await expect(button(profile, labels.save)).toBeEnabled();
        equal(query("SELECT count(*) FROM session"), "2");
        await expect(draft).toHaveValue(name);
        await expect(list.getByText(labels.reauthWarning)).toBeVisible();
        await button(profile, labels.save).click();
        await expect(profile.getByText(labels.nameSaved)).toBeVisible();
        await profile.route("https://github.com/login/oauth/authorize**", async (route) => {
          const state = new URL(route.request().url()).searchParams.get("state");
          ok(state);
          const location = new URL("/api/auth/callback/github", baseURL);
          location.searchParams.set("state", state);
          location.searchParams.set("code", "alex");
          // WebKit cannot fulfill an intercepted request with a redirect.
          await route.fulfill({
            body: `<a href="${location.href}">Approve sign-in</a>`,
            contentType: "text/html",
          });
        });
        await button(profile, labels.reauthenticate).click();
        await profile.getByRole("link", { name: "Approve sign-in" }).click();
        await expect(list.getByLabel(labels.confirmAll)).toBeVisible();
        await expect(draft).toHaveValue(name);
        await expect(list.getByLabel(labels.confirmAll)).not.toBeChecked();
        equal(query("SELECT count(*) FROM session"), "2");
      },
    );

    for (const denied of [false, true]) {
      const outcome = denied ? "failed" : "successful";
      await t.test(
        `${engine.name()} reload after a ${outcome} native sign-out is read-only`,
        async () => {
          await using browser = await engine.launch();
          query("DELETE FROM session");
          const profile = await browser.newPage({ ...options(), javaScriptEnabled: false });
          await signInDirectly(await browser.newPage(options()), "alex");
          await signInDirectly(profile, "alex");
          const list = others(profile);
          const draft = profile.getByRole("textbox", { name: labels.name });
          const name = `Saved before ${outcome} sign-out`;
          await draft.fill(name);
          const current = profile.getByRole("region", { name: labels.session });
          await expect(current).toContainText(labels.javascript, { useInnerText: true });
          await expect(list.getByText(labels.nativeWarning)).toBeVisible();
          await button(profile, labels.save).click();
          await expect(profile.getByText(labels.nameSaved)).toBeVisible();
          await list.getByLabel(labels.confirmAll).check();
          if (denied) query("REVOKE DELETE ON session FROM starter_app");
          try {
            const [sent] = await Promise.all([
              profile.waitForResponse((response) => response.request().method() === "POST"),
              button(profile, labels.signOutAll).click(),
            ]);
            equal(sent.status(), 303);
            await expect(draft).toHaveValue(name);
            await expect(list.getByRole("status")).toHaveText(
              denied ? labels.revokeFailed : labels.revokedAll,
            );
          } finally {
            if (denied) query("GRANT DELETE ON session TO starter_app");
          }
          await signInDirectly(await browser.newPage(options()), "alex");
          const before = query("SELECT count(*) FROM session");
          equal(before, denied ? "3" : "2");
          const reload = await profile.reload({ timeout: 10_000 });
          equal(reload?.request().method(), "GET");
          equal(query("SELECT count(*) FROM session"), before);
          await expect(list.getByLabel(labels.confirmAll)).toBeVisible();
          await expect(list.getByLabel(labels.confirmAll)).not.toBeChecked();
          await expect(list.getByText(labels.revokedAll)).toHaveCount(0);
        },
      );
    }
  }

  await using browser = await chromium.launch();
  await t.test("a failed revocation requires fresh confirmation and can be retried", async () => {
    query("DELETE FROM session");
    await signInDirectly(await browser.newPage(options()), "alex");
    const profile = await browser.newPage(options());
    await signInDirectly(profile, "alex");
    const list = others(profile);
    const confirm = list.getByLabel(labels.confirmAll);
    const submit = button(profile, labels.signOutAll);
    for (const privilege of ["SELECT", "DELETE"]) {
      await confirm.check();
      query(`REVOKE ${privilege} ON session FROM starter_app`);
      try {
        const [response] = await Promise.all([
          profile.waitForResponse(
            (r) => r.url() === `${baseURL}/account` && r.request().method() === "POST",
          ),
          submit.click(),
        ]);
        ok(!(await response.headerValue("set-cookie")));
        await expect(list.getByRole("status")).toHaveText(labels.revokeFailed);
        await expect(confirm).not.toBeChecked();
        equal(query("SELECT count(*) FROM session"), "2");
      } finally {
        query(`GRANT ${privilege} ON session TO starter_app`);
      }
    }
    await confirm.check();
    await submit.click();
    await expect(list.getByRole("status")).toHaveText(labels.revokedAll);
    equal(query("SELECT count(*) FROM session"), "1");
  });

  await t.test("a native form cannot revoke after a new login or account switch", async () => {
    query("DELETE FROM session");
    for (const user of ["alex", "sam"] as const) {
      await signInDirectly(await browser.newPage(options()), user);
    }
    await using context = await browser.newContext({ ...options(), javaScriptEnabled: false });
    const profile = await context.newPage();
    const other = await context.newPage();
    await signInDirectly(profile, "alex");
    for (const user of ["alex", "sam"] as const) {
      await profile.goto("/account");
      await others(profile).getByLabel(labels.confirmAll).check();
      await signInDirectly(other, user);
      await button(profile, labels.signOutAll).click();
      await expect(profile).toHaveURL("/");
      equal(query("SELECT count(*) FROM session"), "3");
    }
    await profile.goto("/account");
    await others(profile).getByLabel(labels.confirmAll).check();
    await button(profile, labels.signOutAll).click();
    await expect(others(profile).getByText(labels.revokedAll)).toBeVisible();
    equal(query("SELECT count(*) FROM session"), "2");
  });
});
