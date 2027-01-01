import { equal, ok } from "node:assert/strict";
import { test } from "node:test";
import { chromium, expect, firefox, type Page, webkit } from "@playwright/test";
import { connect } from "drizzle-orm/postgres";
import messages from "../../messages/en.json" with { type: "json" };
import hebrew from "../../messages/he.json" with { type: "json" };
import { checkAccessibility } from "../accessibility.ts";
import { browserURL } from "../env.ts";
import { startPostgres } from "../postgres.ts";
import {
  application,
  expectPrivateMetadata,
  expectSessionTimes,
  mockGitHubApproval,
  signInDirectly,
} from "./setup.ts";

const baseURL = browserURL(false);
const labels = messages.Account;
const activity = messages.SecurityActivity;
const others = (page: Page) => page.getByRole("region", { name: labels.otherSessions });
const button = (page: Page, name: string) => page.getByRole("button", { exact: true, name });

test("personal session management", async (t) => {
  await using resources = new AsyncDisposableStack();
  const { migration, query, runtime } = await startPostgres(resources);
  const start = application().createServer(runtime);
  // Freeze the server clock for the exact freshness boundary and same-time sign-ins.
  await start(resources, "open", { clockLagMs: 10_000 });
  let address = 0;
  const options = () => ({
    baseURL,
    extraHTTPHeaders: { "x-forwarded-for": `192.0.2.${++address}` },
  });

  t.beforeEach(() => {
    query("DELETE FROM session; DELETE FROM security_event; DELETE FROM user_preferences");
  });

  const engines = process.env.CI === "true" ? [chromium, webkit] : [chromium, webkit, firefox];
  for (const engine of engines) {
    await using browser = await engine.launch();
    const scenario = (name: string, run: () => Promise<void>): Promise<void> =>
      t.test(`${engine.name()} ${name}`, async (subtest) => {
        subtest.after(async () => {
          await Promise.all(browser.contexts().map((context) => context.close()));
        });
        await run();
      });

    await scenario(
      "switching languages clears Server Action feedback and keeps the account",
      async () => {
        const page = await browser.newPage(options());
        await signInDirectly(page, "alex");
        const name = page.getByRole("textbox", { name: labels.name });
        const saved = await name.inputValue();
        await name.fill("   ");
        await button(page, labels.save).click();
        await expect(name).toHaveAccessibleDescription(labels.invalidName);

        await page.getByRole("link", { name: "עברית" }).click();
        await expect(page).toHaveURL("/he/account");
        const translated = page.getByRole("textbox", { name: hebrew.Account.name });
        await expect(translated).toHaveValue(saved);
        await expect(translated).not.toHaveAttribute("aria-invalid", "true");
        await expect(page.getByText(labels.invalidName)).toHaveCount(0);
      },
    );

    await scenario("email language survives a failed save and resets across devices", async () => {
      const page = await browser.newPage(options());
      // Wait for the client session check before tampering with the hydrated form.
      await Promise.all([
        page.waitForResponse(`${baseURL}/api/auth/get-session`),
        signInDirectly(page, "alex"),
      ]);
      const language = page.getByRole("combobox", { name: labels.emailLanguage });
      const save = button(page, labels.emailLanguageSave);
      await expect(language).toHaveValue("");
      await language.evaluate((select) => select.append(new Option("Invalid", "invalid")));
      await language.selectOption("invalid");
      await expect(language).toHaveValue("invalid");
      await save.click();
      await expect(language).toHaveAccessibleDescription(labels.emailLanguageInvalid);
      equal(query("SELECT count(*) FROM user_preferences"), "0");

      await language.selectOption("he");
      query("REVOKE UPDATE (communication_locale) ON user_preferences FROM starter_app");
      try {
        await save.click();
        await expect(language).toHaveAccessibleDescription(labels.emailLanguageFailed);
        await expect(language).toHaveValue("he");
        equal(query("SELECT count(*) FROM user_preferences"), "0");
      } finally {
        query("GRANT UPDATE (communication_locale) ON user_preferences TO starter_app");
      }
      await save.click();
      await expect(language).toHaveAccessibleDescription(labels.emailLanguageSaved);
      await expect(language).toHaveValue("he");
      await expect(page).toHaveURL("/en/account");

      const other = await browser.newPage({ ...options(), javaScriptEnabled: false });
      await signInDirectly(other, "alex");
      await expect(other.getByRole("combobox", { name: labels.emailLanguage })).toHaveValue("he");
      await other.goto("/he/account");
      const translated = other.getByRole("combobox", { name: hebrew.Account.emailLanguage });
      await expect(translated).toHaveValue("he");
      await translated.selectOption("");
      await button(other, hebrew.Account.emailLanguageSave).click();
      await expect(translated).toHaveAccessibleDescription(hebrew.Account.emailLanguageSaved);
      await page.reload();
      await expect(language).toHaveValue("");
      equal(query("SELECT communication_locale IS NULL FROM user_preferences"), "t");
    });

    await scenario("a stale email language form cannot edit either account", async () => {
      const context = await browser.newContext({ ...options(), javaScriptEnabled: false });
      const page = await context.newPage();
      await signInDirectly(page, "alex");
      await page.getByRole("combobox", { name: labels.emailLanguage }).selectOption("he");
      const other = await context.newPage();
      await signInDirectly(other, "sam");
      await expect(other.getByRole("textbox", { name: labels.name })).toHaveValue("Sam");
      await button(page, labels.emailLanguageSave).click();
      await expect(page).toHaveURL("/en");
      equal(query("SELECT count(*) FROM user_preferences"), "0");
    });

    await scenario("shows the other session's sign-in and expiry in Hebrew", async () => {
      await signInDirectly(await browser.newPage(options()), "alex");
      // The frozen clock would otherwise give both sessions the same dates.
      query(`UPDATE session SET created_at = created_at - interval '1 hour',
        expires_at = expires_at - interval '1 hour'`);
      const times = query("SELECT created_at, expires_at FROM session");
      const context = await browser.newContext(options());
      const page = await context.newPage();
      await signInDirectly(page, "alex");
      await page.goto("/he/account");
      const list = page.getByRole("region", { name: hebrew.Account.otherSessions });
      const row = list
        .getByRole("group")
        .filter({ has: button(page, hebrew.Account.signOutSession) });
      await expectSessionTimes(row.locator("legend"), times, "he");
      await checkAccessibility(page, "Hebrew account with another session");
    });

    await scenario("signs out one session and then all others", async () => {
      const first = await browser.newPage({ ...options(), userAgent: "Synthetic session browser" });
      const second = await browser.newPage(options());
      const sam = await browser.newPage(options());
      await signInDirectly(first, "alex");
      query("UPDATE session SET created_at = created_at - interval '1 hour'");
      await signInDirectly(second, "alex");
      const secondTimes = query(
        "SELECT created_at, expires_at FROM session ORDER BY created_at DESC LIMIT 1",
      );
      await signInDirectly(sam, "sam");
      const context = await browser.newContext({
        ...options(),
        viewport: { height: 640, width: 320 },
      });
      const profile = await context.newPage();
      await signInDirectly(profile, "alex");
      await expectPrivateMetadata(profile, labels.title);
      const response = await profile.request.get("/en/account");
      equal(response.status(), 200);
      const html = await response.text();
      const robots = await profile.evaluate((source) => {
        const parsed = new DOMParser().parseFromString(source, "text/html");

        return parsed.querySelector<HTMLMetaElement>('meta[name="robots"]')?.content ?? "";
      }, html);
      ok(/\bnoindex\b/.test(robots), "Account HTML must include a robots noindex directive");
      const secrets = query("SELECT token FROM session UNION SELECT ip_address FROM session");
      ok(!html.includes("Synthetic session browser"));
      ok(!secrets.split(/\s+/).some((value) => html.includes(value)), "Private session metadata");
      ok(await profile.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth));

      const list = others(profile);
      const feedback = list.getByRole("status");
      const draft = profile.getByRole("textbox", { name: labels.name });
      const rows = list.getByRole("group").filter({ has: button(profile, labels.signOutSession) });
      await expect(rows).toHaveCount(2);
      await expectSessionTimes(rows.first().locator("legend"), secondTimes, "en");
      await checkAccessibility(profile, "account with other sessions");
      await draft.fill("Still editing");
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
      await expect(second).toHaveURL("/en");
      await first.reload();
      await expect(first).toHaveURL("/en/account");

      await list.getByLabel(labels.confirmAll).check();
      await button(profile, labels.signOutAll).click();
      await expect(feedback).toHaveText(labels.revokedAll);
      await expect(list.getByText(labels.noOtherSessions)).toBeVisible();
      await expect(list.getByText(labels.nativeWarning)).toHaveCount(0);
      await expect(draft).toHaveValue("Still editing");
      await first.reload();
      await expect(first).toHaveURL("/en");
      for (const retained of [profile, sam]) {
        await retained.reload();
        await expect(retained).toHaveURL("/en/account");
      }
      equal(query("SELECT count(*) FROM session"), "2");
      await profile.getByRole("link", { name: activity.title }).click();
      await expectPrivateMetadata(profile, activity.title);
      const events = profile.getByRole("listitem");
      await expect(events).toHaveCount(5);
      await checkAccessibility(profile, "security activity");
      await expect(events.first()).toContainText(activity.revokeAll);
      await expect(events.nth(1)).toContainText(activity.revokeSession);
      await sam.goto("/en/account/activity");
      await expect(sam.getByRole("listitem")).toHaveCount(1);
    });

    await scenario("warns before sign-out while scripts are loading", async () => {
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

    await scenario("requires a new sign-in and confirmation at 15 minutes", async () => {
      await signInDirectly(await browser.newPage(options()), "alex");
      const profile = await browser.newPage(options());
      await signInDirectly(profile, "alex");
      query(
        "UPDATE session SET created_at = created_at - interval '15 minutes' + interval '1 millisecond'",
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
      await expect(profile.getByText(activity.recentSignIn)).toBeVisible();
      const stale = await profile.request.get("/en/account/activity", { maxRedirects: 0 });
      equal(stale.status(), 307);
      equal(stale.headers().location, "/en/account#sign-in-methods");
      await expect(list.getByRole("checkbox")).toHaveCount(0);
      await expect(button(profile, labels.signOut)).toBeEnabled();
      await expect(button(profile, labels.save)).toBeEnabled();
      equal(query("SELECT count(*) FROM session"), "2");
      await expect(draft).toHaveValue(name);
      await expect(profile.getByText(labels.reauthWarning)).toBeVisible();
      await button(profile, labels.save).click();
      await expect(profile.getByText(labels.nameSaved)).toBeVisible();
      const approve = await mockGitHubApproval(profile, "alex");
      await button(profile, labels.reauthenticate.replace("{provider}", "GitHub")).click();
      await approve.click();
      await expect(list.getByLabel(labels.confirmAll)).toBeVisible();
      await expect(draft).toHaveValue(name);
      await expect(list.getByLabel(labels.confirmAll)).not.toBeChecked();
      equal(query("SELECT count(*) FROM session"), "2");
    });

    for (const denied of [false, true]) {
      const outcome = denied ? "failed" : "successful";
      await scenario(`reload after a ${outcome} native sign-out is read-only`, async () => {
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
          const notice = denied ? "failed" : "updated";
          await expect(profile).toHaveURL(`/en/account?sessions=${notice}#other-sessions`);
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
      });
    }

    if (engine !== chromium) continue;

    const owner = await connect({ ssl: false, url: migration });
    resources.defer(() => owner.end());
    await scenario("concurrent sign-outs of the same session record one event", async () => {
      const profile = await browser.newPage(options());
      await signInDirectly(profile, "alex");
      const signOut = () =>
        profile.request.post("/api/auth/sign-out", { headers: { origin: baseURL } });
      const { pending } = await owner.transaction(async (tx) => {
        // Let both requests verify the session before either can delete it.
        await tx.query("LOCK TABLE session IN SHARE MODE");
        const pending = Promise.all([signOut(), signOut()]);
        const waiting =
          "SELECT count(*) FROM pg_locks WHERE relation = 'session'::regclass AND NOT granted";
        await expect.poll(() => query(waiting)).toBe("2");

        return { pending };
      });
      for (const response of await pending) equal(response.status(), 200);
      equal(query("SELECT count(*) FROM session"), "0");
      equal(query("SELECT count(*) FROM security_event WHERE action = 'signOut'"), "1");
    });

    await scenario("sign-out finishes while the activity table remains locked", async () => {
      const profile = await browser.newPage(options());
      await signInDirectly(profile, "alex");
      await owner.transaction(async (tx) => {
        await tx.query("LOCK TABLE security_event IN SHARE MODE");
        await button(profile, labels.signOut).click();
        await expect(profile).toHaveURL("/en");
        equal(query("SELECT count(*) FROM session"), "0");
        equal(
          query(
            "SELECT count(*) FROM pg_locks WHERE relation = 'security_event'::regclass AND NOT granted",
          ),
          "0",
        );
      });
      equal(query("SELECT count(*) FROM security_event WHERE action = 'signOut'"), "0");
    });

    await scenario("activity failures do not block sign-in or sign-out", async () => {
      const profile = await browser.newPage(options());
      query("REVOKE SELECT, INSERT (action, provider, user_id) ON security_event FROM starter_app");
      try {
        await signInDirectly(profile, "alex");
        await profile.getByRole("link", { name: activity.title }).click();
        await expect(profile.getByText(activity.unavailable)).toBeVisible();
        await profile.getByRole("link", { name: labels.title }).click();
        await button(profile, labels.signOut).click();
        await expect(profile).toHaveURL("/en");
        equal(query("SELECT count(*) FROM session"), "0");
        await profile.goto("/en/account/activity");
        await expect(profile).toHaveURL("/en");
      } finally {
        query("GRANT SELECT, INSERT (action, provider, user_id) ON security_event TO starter_app");
      }
    });

    await scenario(
      "a failed revocation requires fresh confirmation and can be retried",
      async () => {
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
                (r) => r.url() === `${baseURL}/en/account` && r.request().method() === "POST",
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
      },
    );

    await scenario("a native form cannot revoke after a new login or account switch", async () => {
      for (const user of ["alex", "sam"] as const) {
        await signInDirectly(await browser.newPage(options()), user);
      }
      await using context = await browser.newContext({ ...options(), javaScriptEnabled: false });
      const profile = await context.newPage();
      const other = await context.newPage();
      await signInDirectly(profile, "alex");
      for (const user of ["alex", "sam"] as const) {
        await profile.goto("/en/account");
        await others(profile).getByLabel(labels.confirmAll).check();
        await signInDirectly(other, user);
        await button(profile, labels.signOutAll).click();
        await expect(profile).toHaveURL("/en");
        equal(query("SELECT count(*) FROM session"), "3");
      }
      await profile.goto("/en/account");
      await others(profile).getByLabel(labels.confirmAll).check();
      await button(profile, labels.signOutAll).click();
      await expect(others(profile).getByText(labels.revokedAll)).toBeVisible();
      equal(query("SELECT count(*) FROM session"), "2");
    });
  }
});
