import { equal, ok } from "node:assert/strict";
import { test } from "node:test";
import { chromium, expect } from "@playwright/test";
import { connect } from "drizzle-orm/postgres";
import messages from "../../messages/en.json" with { type: "json" };
import shared from "../../messages/en-shared.json" with { type: "json" };
import hebrew from "../../messages/he.json" with { type: "json" };
import { A11Y_COOKIE } from "../../src/features/accessibility/preferences.ts";
import { checkAccessibility } from "../accessibility.ts";
import { browserURL } from "../env.ts";
import { startPostgres } from "../postgres.ts";
import { application, expectPrivateMetadata, expectSessionTimes, signInDirectly } from "./setup.ts";

const baseURL = browserURL(false);
const labels = messages.Admin;

test("operator-assigned administration", async (t) => {
  await using resources = new AsyncDisposableStack();
  const { migration, query, runtime } = await startPostgres(resources);
  const start = application().createServer(runtime);
  await using browser = await chromium.launch();
  const context = await browser.newContext({
    baseURL,
    extraHTTPHeaders: { "x-forwarded-for": "192.0.2.10" },
    viewport: { height: 640, width: 320 },
  });
  const admin = await context.newPage();
  const member = await browser.newPage({ baseURL });
  const directory = admin.getByRole("link", { name: labels.title });
  const button = (name: string) => admin.getByRole("button", { exact: true, name });
  const status = (message: string) => admin.getByRole("status").filter({ hasText: message });
  const missing = messages.NotFound.missing;
  const reason = "Synthetic moderation reason";
  const ban = async (duration = "1", explanation = reason): Promise<void> => {
    await admin.getByLabel(labels.reason).fill(explanation);
    await admin.getByLabel(labels.duration).selectOption(duration);
    await admin.getByLabel(labels.confirmBan).check();
    await button(labels.ban).click();
  };
  const noOverflow = async (): Promise<void> => {
    ok(
      await admin.evaluate(
        () => document.documentElement.scrollWidth <= document.documentElement.clientWidth,
      ),
    );
  };

  {
    await using server = new AsyncDisposableStack();
    await start(server, "open");
    await admin.goto("/en/admin");
    await expect(admin).toHaveURL("/en");
    await signInDirectly(admin, "alex");
    await expect(directory).toHaveCount(0);
    await signInDirectly(member, "sam");
    await expect(member).toHaveURL("/en/account");
  }

  const alex = query(`SELECT id FROM "user" WHERE name = 'Alex'`);
  const sam = query(`SELECT id FROM "user" WHERE name = 'Sam'`);
  ok(alex && sam);
  const details = `/en/admin/${sam}`;
  const sessions = `FROM session WHERE user_id = '${sam}'`;
  const samRow = `FROM "user" WHERE id = '${sam}'`;
  const events = (id: string): string =>
    query(`SELECT string_agg(action || ':' || affected_sessions, ',' ORDER BY id)
      FROM audit_event WHERE target_id = '${id}'`);
  query(`UPDATE "user" SET role = 'admin';
    INSERT INTO "user" (id, name, email) VALUES ('peer', 'Peer', 'peer@example.com');
    INSERT INTO "user" (id, name, email)
      SELECT 'test-' || i, 'Test ' || i, i || '@example.org' FROM generate_series(1, 20) AS i`);

  {
    await using server = new AsyncDisposableStack();
    await start(server, "closed", { adminIds: [alex, "peer"] });

    await t.test("stored roles, invalid filters and missing users get the same 404", async () => {
      await using preview = await context.newPage();
      for (const [page, path] of [
        [member, "/en/admin"],
        [member, details],
        [preview, "/en/admin?status=invalid"],
        [preview, "/en/admin/missing"],
      ] as const) {
        equal((await page.goto(path))?.status(), 404);
        await expect(page.getByRole("heading", { name: missing })).toBeVisible();
        await expect(page).toHaveTitle(`${missing} · ${shared.Common.appName}`);
      }
    });

    await t.test("raw admin routes stay closed", async () => {
      await admin.reload();
      await expect(directory).toBeVisible();
      for (const path of ["get-user", "list-users"]) {
        equal((await admin.request.get(`/api/auth/admin/${path}`)).status(), 404);
      }
      for (const path of [
        "set-role",
        "create-user",
        "update-user",
        "list-user-sessions",
        "ban-user",
        "unban-user",
        "impersonate-user",
        "stop-impersonating",
        "revoke-user-session",
        "revoke-user-sessions",
        "remove-user",
        "set-user-password",
        "has-permission",
      ]) {
        equal((await admin.request.post(`/api/auth/admin/${path}`)).status(), 404);
      }
    });

    await t.test("directory pagination, search, status and protected administrators", async () => {
      await directory.click();
      await expect(admin.getByRole("listitem")).toHaveCount(20);
      await expectPrivateMetadata(admin, labels.title);
      await checkAccessibility(admin, "admin directory");
      await noOverflow();
      await admin.getByRole("link", { name: labels.next }).click();
      await expect(admin.getByRole("listitem")).toHaveCount(3);
      await admin.getByLabel(labels.search).fill("SAM@");
      await admin.getByLabel(labels.status).selectOption("active");
      await button(labels.apply).click();
      await expect(admin.getByRole("listitem")).toHaveCount(1);
      await admin.getByRole("link", { name: /sam@example.com/ }).click();
      await expect(admin).toHaveURL(details);
      await expectPrivateMetadata(admin, labels.details);
      for (const id of [alex, "peer"]) {
        await admin.goto(`/en/admin/${id}`);
        await expect(admin.getByText(labels.protected)).toBeVisible();
        await expect(admin.locator("form")).toHaveCount(0);
      }
    });

    await t.test(
      "switching languages keeps filters and user IDs but resets moderation",
      async () => {
        await using page = await context.newPage();
        await page.goto("/en/admin?status=active#search");
        await expect(page.getByLabel(labels.status)).toHaveValue("active");
        const link = page.getByRole("link", { name: "עברית" });
        await expect(link).toHaveAttribute("href", "/he/admin?status=active#search");
        await link.click();
        await expect(page).toHaveURL("/he/admin?status=active#search");
        await expect(page.getByLabel(hebrew.Admin.status)).toHaveValue("active");
        await page.goto("/he/admin/test-1");
        await page.getByLabel(hebrew.Admin.confirmBan).check();
        await page.getByRole("link", { name: "English" }).click();
        await expect(page).toHaveURL("/en/admin/test-1");
        await expect(page.getByLabel(labels.confirmBan)).not.toBeChecked();
      },
    );

    await t.test("shows the member's session times in Hebrew", async () => {
      await using page = await context.newPage();
      const times = query(`SELECT created_at, expires_at ${sessions}`);
      await page.goto(`/he/admin/${sam}`);
      const rows = page.locator("ol:has(time)").getByRole("listitem");
      await expectSessionTimes(rows, times, "he");
      await checkAccessibility(page, "Hebrew admin session controls");
    });

    await t.test("moderation and session details require a recent sign-in", async () => {
      await Promise.all([
        admin.waitForResponse(`${baseURL}/api/auth/get-session`),
        admin.goto(details),
      ]);
      await admin.getByLabel(labels.confirmAll).check();
      await checkAccessibility(admin, "admin ban and session controls");
      query(
        `UPDATE session SET created_at = created_at - interval '15 minutes' WHERE user_id = '${alex}'`,
      );
      await button(labels.revokeAll).click();
      await expect(admin).toHaveURL("/en/account#sign-in-methods");
      await expect(admin.getByText(messages.Account.reauthWarning)).toBeVisible();
      await directory.click();
      await admin.getByRole("link", { name: /sam@example.com/ }).click();
      await expect(admin.getByRole("heading", { name: labels.sessions })).toHaveCount(0);
      await expect(admin.locator("form")).toHaveCount(0);
      await admin.getByRole("link", { name: labels.recentSignIn }).click();
      await expect(admin.getByText(messages.Account.reauthWarning)).toBeVisible();
      await signInDirectly(admin, "alex");
      await admin.goto(details);
      await expect(admin.getByLabel(labels.confirmAll)).not.toBeChecked();
      equal(query(`SELECT count(*) ${sessions}`), "1");
      equal(events(sam), "");
    });

    await t.test("an old unban form cannot lift a replacement ban", async () => {
      const profile = "/en/admin/test-1";
      await admin.goto(profile);
      await ban("permanent");
      await expect(button(labels.unban)).toBeVisible();
      await expect(button(labels.editBan)).toHaveCount(0);
      await expect(button(labels.updateName)).toHaveCount(0);
      const original = await context.newPage();
      await original.goto(profile);
      await original.getByLabel(labels.confirmUnban).check();

      await admin.getByLabel(labels.confirmUnban).check();
      await button(labels.unban).click();
      await expect(button(labels.ban)).toBeVisible();
      await ban("7", "New restriction");
      await expect(admin.getByText("New restriction")).toBeVisible();

      await original.getByRole("button", { name: labels.unban }).click();
      await expect(original.getByText(labels.stale)).toBeVisible();
      await expect(original.getByText("New restriction")).toBeVisible();
      await expect(original.getByLabel(labels.confirmUnban)).not.toBeChecked();
      equal(events("test-1"), "ban:0,unban:0,ban:0");
      equal(
        query(`SELECT banned AND ban_reason = 'New restriction' AND ban_expires IS NOT NULL
          FROM "user" WHERE id = 'test-1'`),
        "t",
      );
      await original.close();
      await admin.getByLabel(labels.confirmUnban).check();
      await button(labels.unban).click();
      await expect(button(labels.ban)).toBeVisible();
    });

    await t.test("clearing the directory resets both filters and the next search", async () => {
      await admin.goto("/en/admin");
      await admin.getByLabel(labels.status).selectOption("banned");
      await admin.getByLabel(labels.search).fill("Sam");
      await admin.getByRole("link", { name: labels.clear }).click();
      await expect(admin.getByLabel(labels.status)).toHaveValue("all");
      await expect(admin.getByLabel(labels.search)).toHaveValue("");
      await admin.goto("/en/admin?search=Sam&status=banned");
      await expect(admin.getByText(labels.empty)).toBeVisible();
      await admin.getByRole("link", { name: labels.clear }).click();
      await expect(admin).toHaveURL("/en/admin");
      await expect(admin.getByRole("listitem")).toHaveCount(20);
      await expect(admin.getByLabel(labels.status)).toHaveValue("all");
      await expect(admin.getByLabel(labels.search)).toHaveValue("");
      await button(labels.apply).click();
      await expect(admin).toHaveURL("/en/admin?search=&status=all");
      await expect(admin.getByRole("listitem")).toHaveCount(20);
    });

    await t.test(
      "active sessions are private and revocation is scoped to the selected user",
      async () => {
        const other = await browser.newPage({ baseURL });
        await signInDirectly(other, "sam");
        const otherTimes = query(
          `SELECT created_at, expires_at ${sessions} ORDER BY created_at DESC LIMIT 1`,
        );
        query(`INSERT INTO session (id, token, user_id, expires_at, updated_at)
        VALUES ('expired', 'expired-secret', '${sam}',
          (now() AT TIME ZONE 'UTC') - interval '1 hour', now())`);
        const response = await admin.goto(details);
        ok(response);
        const html = await response.text();
        for (const token of query("SELECT token FROM session").split(/\r?\n/)) {
          ok(!html.includes(token), "The admin page must not serialize tokens");
        }
        const rows = admin.locator("ol:has(time)").getByRole("listitem");
        await expect(rows).toHaveCount(2);
        await expectSessionTimes(rows.first(), otherTimes, "en");
        await noOverflow();
        const select = admin.getByLabel(labels.session);
        await select.selectOption({ label: "1" });
        await button(labels.revoke).click();
        await expect(admin.getByLabel(labels.confirmRevoke)).toBeFocused();
        await admin.keyboard.press("Space");
        await admin.keyboard.press("Tab");
        await expect(button(labels.revoke)).toBeFocused();
        await admin.keyboard.press("Enter");
        await expect(rows).toHaveCount(1);
        await expect(status(labels.success)).toBeFocused();
        await other.goto("/en/account");
        await expect(other).toHaveURL("/en");
        await member.goto("/en/account");
        await expect(member).toHaveURL("/en/account");
        await other.close();

        query(`INSERT INTO session (id, token, user_id, expires_at, updated_at)
          VALUES ('new', 'synthetic-new', '${sam}', now() + interval '1 day', now())`);
        await admin.getByLabel(labels.confirmAll).check();
        await button(labels.revokeAll).click();
        await expect(admin.getByText(labels.noSessions)).toBeVisible();
        await member.reload();
        await expect(member).toHaveURL("/en");
        equal(query(`SELECT count(*) ${sessions}`), "1");
        equal(query(`SELECT count(*) FROM session WHERE user_id = '${alex}'`), "1");
        equal(events(sam), "revokeSession:1,revokeAll:2");
      },
    );

    await t.test("a failed audit insert rolls back the ban and session deletion", async () => {
      query(`INSERT INTO session (id, token, user_id, expires_at, updated_at)
        VALUES ('audit', 'synthetic-audit', 'test-4', now() + interval '1 day', now())`);
      await admin.goto("/en/admin/test-4");
      query("REVOKE INSERT (action) ON audit_event FROM starter_app");
      try {
        await ban();
        await expect(status(labels.failed)).toBeVisible();
      } finally {
        query("GRANT INSERT (action) ON audit_event TO starter_app");
      }
      equal(query(`SELECT banned, ban_revision FROM "user" WHERE id = 'test-4'`), "f|0");
      equal(query("SELECT id FROM session WHERE user_id = 'test-4'"), "audit");
      equal(events("test-4"), "");

      await admin.getByLabel(labels.confirmBan).check();
      await button(labels.ban).click();
      await expect(button(labels.unban)).toBeVisible();
      equal(events("test-4"), "ban:1");
      await admin.getByLabel(labels.confirmUnban).check();
      await button(labels.unban).click();
      await expect(button(labels.ban)).toBeVisible();
      equal(events("test-4"), "ban:1,unban:0");
    });

    const submitBanWithDeletionDenied = async (): Promise<void> => {
      query("REVOKE DELETE ON session FROM starter_app");
      try {
        await ban("30");
        await expect(status(labels.failed)).toBeVisible();
      } finally {
        query("GRANT DELETE ON session TO starter_app");
      }
      await expect(admin.getByLabel(labels.reason)).toHaveValue(reason);
      await expect(admin.getByLabel(labels.duration)).toHaveValue("30");
      await expect(admin.getByLabel(labels.confirmBan)).not.toBeChecked();
    };

    await t.test(
      "a failed revocation rolls back a ban and a successful ban blocks sign-in",
      async () => {
        await signInDirectly(member, "sam");
        await expect(member).toHaveURL("/en/account");
        await admin.goto(details);
        await submitBanWithDeletionDenied();
        equal(query(`SELECT banned ${samRow}`), "f");
        await member.reload();
        await expect(member).toHaveURL("/en/account");
        await admin.getByLabel(labels.confirmBan).check();
        await button(labels.ban).click();
        await expect(button(labels.unban)).toBeVisible();
        await expect(admin.getByText(reason)).toBeVisible();
        equal(query(`SELECT count(*) ${sessions}`), "0");
        equal(events(sam), "revokeSession:1,revokeAll:2,ban:2");
        equal(
          query(`SELECT ban_expires > (now() AT TIME ZONE 'UTC') + interval '29 days' ${samRow}`),
          "t",
        );
        await member.reload();
        await expect(member).toHaveURL("/en");
        await signInDirectly(member, "sam");
        await expect(member.getByText(messages.Home.banned)).toBeVisible();
        ok(!(await member.content()).includes(reason));
        ok(!decodeURIComponent(member.url()).includes(reason));
        await admin.goto("/en/admin?status=banned");
        await expect(admin.getByRole("listitem")).toHaveCount(1);
        await expect(admin.getByText(/sam@example.com/)).toBeVisible();
      },
    );

    // Keep the next OAuth flows within the per-client sign-in limit.
    const returning = await browser.newPage({
      baseURL,
      extraHTTPHeaders: { "x-forwarded-for": "192.0.2.21" },
    });
    await t.test("expired bans and explicit unbans allow a fresh sign-in", async () => {
      query(`UPDATE "user" SET ban_expires = (now() AT TIME ZONE 'UTC') - interval '1 minute'
        WHERE id = '${sam}'`);
      await admin.goto("/en/admin?status=banned");
      await expect(admin.getByText(labels.empty)).toBeVisible();
      await signInDirectly(returning, "sam");
      await expect(returning).toHaveURL("/en/account");
      equal(query(`SELECT NOT banned AND ban_reason IS NULL ${samRow}`), "t");
      await admin.goto(details);
      await ban("permanent");
      await expect(button(labels.unban)).toBeVisible();
      equal(query(`SELECT banned AND ban_expires IS NULL ${samRow}`), "t");
      await admin.getByLabel(labels.confirmUnban).check();
      await button(labels.unban).click();
      await expect(button(labels.ban)).toBeVisible();
      equal(query(`SELECT NOT banned AND ban_reason IS NULL ${samRow}`), "t");
      await returning.goto("/en/account");
      await expect(returning).toHaveURL("/en");
      await signInDirectly(returning, "sam");
      await expect(returning).toHaveURL("/en/account");
    });

    for (const edit of [false, true]) {
      const id = edit ? "test-3" : "test-2";
      const expected = edit ? "Edited moderation reason" : reason;
      const draft = edit ? "an edited" : "an untouched";
      await t.test(`revoking sessions preserves ${draft} ban draft after a failure`, async () => {
        query(`INSERT INTO session (id, token, user_id, expires_at, updated_at)
          VALUES ('${id}', 'synthetic-${id}', '${id}', now() + interval '1 day', now())`);
        await admin.goto(`/en/admin/${id}`);
        await submitBanWithDeletionDenied();
        if (edit) await admin.getByLabel(labels.reason).fill(expected);
        await admin.getByLabel(labels.confirmAll).check();
        await button(labels.revokeAll).click();
        await expect(admin.getByText(labels.noSessions)).toBeVisible();
        await expect(admin.getByLabel(labels.confirmBan)).not.toBeChecked();
        await expect(admin.getByLabel(labels.reason)).toHaveValue(expected);
        await expect(admin.getByLabel(labels.duration)).toHaveValue("30");

        await admin.getByLabel(labels.confirmBan).check();
        await button(labels.ban).click();
        await expect(button(labels.unban)).toBeVisible();
        equal(query(`SELECT ban_reason FROM "user" WHERE id = '${id}'`), expected);
        equal(
          query(`SELECT ban_expires - updated_at BETWEEN interval '29 days 23 hours 59 minutes'
          AND interval '30 days' FROM "user" WHERE id = '${id}'`),
          "t",
        );
      });
    }

    const owner = await connect({ ssl: false, url: migration });
    server.defer(() => owner.end());
    for (const expired of [false, true]) {
      const name = expired
        ? "clearing an expired ban cannot remove a newer ban"
        : "a concurrent ban wins even after the initial sign-in check";
      await t.test(name, async () => {
        if (expired)
          query(`UPDATE "user" SET ban_expires = (now() AT TIME ZONE 'UTC') - interval '1 minute'
          WHERE id = '${sam}'`);
        const client = await browser.newPage({
          baseURL,
          extraHTTPHeaders: { "x-forwarded-for": "192.0.2.22" },
        });
        const { pending } = await owner.transaction(async (tx) => {
          const result = await tx.query(
            'UPDATE "user" SET banned = true, ban_expires = NULL WHERE id = $1 RETURNING pg_backend_pid()',
            [sam],
          );
          const holder = result.rows[0]?.[0];
          ok(typeof holder === "number");
          await tx.query("DELETE FROM session WHERE user_id = $1", [sam]);
          const pending = signInDirectly(client, "sam");
          const blocked = `SELECT EXISTS (
            SELECT FROM pg_stat_activity WHERE usename = 'starter_app'
              AND query ILIKE '${expired ? "%update%user%" : "%for share%"}'
              AND ${holder} = ANY(pg_blocking_pids(pid))
          )`;
          await expect.poll(() => query(blocked)).toBe("t");

          return { pending };
        });
        await pending;
        await expect(client.getByText(messages.Home.banned)).toBeVisible();
        equal(query(`SELECT banned AND ban_expires IS NULL ${samRow}`), "t");
        equal(query(`SELECT count(*) ${sessions}`), "0");
        await client.close();
      });
    }

    // Leave a real form open while the operator changes the administrator list.
    await admin.goto(details);
    await admin.getByLabel(labels.confirmUnban).check();
  }

  // WebKit can reuse a dead connection after a restart. Confirm the same login with a
  // read-only request from the open page before submitting the form exactly once.
  const submitAfterRestart = async (action: string = labels.unban): Promise<void> => {
    await expect
      .poll(() =>
        admin.evaluate(async () => {
          const response = await fetch("/api/auth/get-session").catch(() => null);
          return response?.ok ? (await response.json())?.user.id : null;
        }),
      )
      .toBe(alex);
    await button(action).click();
  };

  const beforeDeniedChanges = query("SELECT count(*) FROM audit_event");
  await t.test("an open form cannot moderate a newly protected administrator", async () => {
    await using server = new AsyncDisposableStack();
    await start(server, "closed", { adminIds: [alex, sam] });
    await submitAfterRestart();
    await expect(status(labels.denied)).toBeVisible();
    equal(query(`SELECT banned ${samRow}`), "t");
    await admin.getByLabel(labels.confirmUnban).check();
  });

  await t.test(
    "removing the admin ID invalidates an open form and leaves the account signed in",
    async () => {
      await using server = new AsyncDisposableStack();
      await start(server, "closed");
      await submitAfterRestart();
      await expect(admin.getByRole("heading", { name: missing })).toBeVisible();
      await expect(admin).toHaveTitle(`${missing} · ${shared.Common.appName}`);
      equal(query(`SELECT banned ${samRow}`), "t");
      await admin.goto("/en/admin");
      await expect(admin.getByRole("heading", { name: missing })).toBeVisible();
      await admin.goto("/en/account");
      await expect(admin.locator("code")).toHaveText(alex);
      await expect(directory).toHaveCount(0);
      equal(query("SELECT count(*) FROM audit_event"), beforeDeniedChanges);
    },
  );

  await t.test("the directory, moderation and sign-in share the same expiry boundary", async () => {
    await using server = new AsyncDisposableStack();
    await start(server, "closed", { adminIds: [alex], clockLagMs: 10_000 });
    const client = await browser.newPage({ baseURL });
    await admin.goto(details);
    await admin.getByLabel(labels.confirmUnban).check();
    await button(labels.unban).click();
    await expect(button(labels.ban)).toBeVisible();
    await ban();
    await expect(button(labels.unban)).toBeVisible();

    // The fixture freezes Date. Subtract the one-day duration to reach exactly that instant.
    query(`UPDATE "user" SET ban_expires = ban_expires - interval '1 day' WHERE id = '${sam}'`);
    equal(query(`SELECT ban_expires < (now() AT TIME ZONE 'UTC') ${samRow}`), "t");
    await admin.goto("/en/admin?status=banned");
    await expect(admin.getByText(/sam@example.com/)).toBeVisible();
    await admin.goto(details);
    await expect(button(labels.unban)).toBeVisible();
    await signInDirectly(client, "sam");
    await expect(client.getByText(messages.Home.banned)).toBeVisible();

    query(
      `UPDATE "user" SET ban_expires = ban_expires - interval '1 millisecond' WHERE id = '${sam}'`,
    );
    await admin.goto("/en/admin?status=active&search=Sam");
    await expect(admin.getByText(/sam@example.com/)).toBeVisible();
    await admin.goto(details);
    await expect(button(labels.ban)).toBeVisible();
    await signInDirectly(client, "sam");
    await expect(client).toHaveURL("/en/account");
  });

  const name = admin.getByLabel(messages.Account.name, { exact: true });
  const confirmName = admin.getByLabel(labels.confirmName);
  const confirmEdit = admin.getByLabel(labels.confirmEditBan);
  const duration = admin.getByLabel(labels.newDuration);
  {
    const profile = "/en/admin/test-5";
    const row = `FROM "user" WHERE id = 'test-5'`;
    await using server = new AsyncDisposableStack();
    await start(server, "closed", {
      adminIds: [alex, "peer"],
      adminPermissions: { editBan: true, updateDisplayName: true },
    });

    await t.test(
      "display name edits require confirmation and the name originally shown",
      async () => {
        query(`INSERT INTO account (id, provider_id, account_id, user_id, updated_at)
          VALUES ('linked', 'github', '555', 'test-5', now());
          INSERT INTO session (id, token, user_id, expires_at, updated_at)
          VALUES ('active', 'synthetic-active', 'test-5', now() + interval '1 day', now())`);
        await admin.goto("/en/admin/peer");
        await expect(admin.locator("form")).toHaveCount(0);
        await admin.goto(profile);
        await expect(name).toHaveValue("Test 5");
        await name.fill("   ");
        await button(labels.updateName).click();
        await expect(confirmName).toBeFocused();
        await confirmName.check();
        await button(labels.updateName).click();
        await expect(status(messages.Account.invalidName)).toBeFocused();
        await expect(confirmName).not.toBeChecked();

        await name.fill("Old draft");
        query(`UPDATE "user" SET name = 'Newer name' WHERE id = 'test-5'`);
        await confirmName.check();
        await button(labels.updateName).click();
        await expect(status(labels.stale)).toBeVisible();
        await expect(name).toHaveValue("Newer name");
        equal(events("test-5"), "");

        await name.fill("  רוני O’Neil  ");
        await confirmName.check();
        await button(labels.updateName).click();
        await expect(status(labels.success)).toBeFocused();
        await expect(name).toHaveValue("רוני O’Neil");
        await expect(confirmName).not.toBeChecked();
        equal(query(`SELECT name, email ${row}`), "רוני O’Neil|5@example.org");
        equal(
          query(`SELECT provider_id, account_id FROM account WHERE user_id = 'test-5'`),
          "github|555",
        );
        equal(query(`SELECT id FROM session WHERE user_id = 'test-5'`), "active");
        equal(events("test-5"), "updateDisplayName:0");
      },
    );

    await t.test(
      "editing an active ban keeps its expiry by default and invalidates old forms",
      async () => {
        await ban("7");
        await expect(duration).toHaveValue("keep");
        await expect(admin.getByLabel(labels.reason)).toHaveValue(reason);
        await checkAccessibility(admin, "admin edit and unban controls");
        await noOverflow();
        const expiry = query(`SELECT ban_expires ${row}`);
        const original = await context.newPage();
        await original.goto(profile);
        await original.getByLabel(labels.confirmUnban).check();
        await admin.getByLabel(labels.reason).fill("Updated reason");
        await confirmEdit.check();
        await button(labels.editBan).click();
        await expect(admin.getByText("Updated reason")).toBeVisible();
        await expect(confirmEdit).not.toBeChecked();
        equal(query(`SELECT banned, ban_expires, ban_revision ${row}`), `t|${expiry}|2`);

        await original.getByRole("button", { name: labels.unban }).click();
        await expect(original.getByText(labels.stale)).toBeVisible();
        await original.getByLabel(labels.reason).fill("Stale reason");
        await original.getByLabel(labels.confirmEditBan).check();
        await duration.selectOption("permanent");
        await confirmEdit.check();
        await button(labels.editBan).click();
        await expect(duration).toHaveValue("keep");
        await original.getByRole("button", { name: labels.editBan }).click();
        await expect(original.getByLabel(labels.reason)).toHaveValue("Updated reason");
        await expect(original.getByLabel(labels.confirmEditBan)).not.toBeChecked();
        await original.close();
        equal(query(`SELECT banned, ban_expires, ban_revision ${row}`), "t||3");
        equal(events("test-5"), "updateDisplayName:0,ban:1,editBan:0,editBan:0");
      },
    );

    // Keep the open forms and each allowed operation independent of the earlier ban edits.
    query(`UPDATE "user" SET banned = true, ban_reason = 'Existing ban', ban_revision = 1
      WHERE id IN ('test-6', 'test-7', 'test-8')`);
    await t.test("the longest admin choices fit at 320px with enlarged, spaced text", async () => {
      query(`INSERT INTO session (id, token, user_id, expires_at, updated_at)
        VALUES ('preview', 'synthetic-preview', 'test-9', now() + interval '1 day', now())`);
      await using preview = await browser.newPage({
        baseURL,
        storageState: await context.storageState(),
        viewport: admin.viewportSize(),
      });
      await preview
        .context()
        .addCookies([{ name: A11Y_COOKIE, url: baseURL, value: "200.readableFont.textSpacing" }]);
      for (const [path, label] of [
        ["/en/admin/test-6", labels.newDuration],
        ["/en/admin/test-9", labels.session],
      ] as const) {
        await preview.goto(path);
        const select = preview.getByLabel(label);
        await expect(select).toBeVisible();
        await expect(select).toHaveCSS("font-size", "32px");
        await expect(select).not.toHaveCSS("letter-spacing", "normal");
        ok(await preview.evaluate(() => document.documentElement.scrollWidth <= 320));
        // A native select's intrinsic width accommodates its widest option, including the arrow.
        const fits = await select.evaluate((element: HTMLSelectElement) => {
          const width = element.offsetWidth;
          element.style.maxInlineSize = "none";

          return element.offsetWidth <= width;
        });
        ok(fits, `${label} must show the full selection`);
      }
    });

    await admin.goto("/en/admin/test-6");
    await name.fill("Unapproved");
    await confirmName.check();
    await admin.getByLabel(labels.reason).fill("Unapproved");
  }

  const assertDeniedTargetUnchanged = (): void => {
    equal(
      query(`SELECT name, banned, ban_reason, ban_revision, ban_expires
        FROM "user" WHERE id = 'test-6'`),
      "Test 6|t|Existing ban|1|",
    );
    equal(events("test-6"), "");
  };

  await t.test("disabled edits are denied even from previously rendered forms", async () => {
    for (const adminPermissions of [
      { ban: false, editBan: true },
      { editBan: true, unban: false },
      { editBan: true, getUser: false, updateDisplayName: true },
      {},
    ]) {
      await using server = new AsyncDisposableStack();
      await start(server, "closed", { adminIds: [alex], adminPermissions });
      await confirmEdit.check();
      await submitAfterRestart(labels.editBan);
      await expect(status(labels.denied)).toBeFocused();
      await expect(confirmEdit).not.toBeChecked();
      assertDeniedTargetUnchanged();
      await button(labels.updateName).click();
      await expect(confirmName).not.toBeChecked();
      await expect(status(labels.denied)).toBeVisible();
      assertDeniedTargetUnchanged();
      await confirmName.check();
    }
  });

  for (const operation of ["updateDisplayName", "editBan"] as const) {
    await t.test(`${operation} works independently of the other optional permission`, async () => {
      await using server = new AsyncDisposableStack();
      await start(server, "closed", { adminIds: [alex], adminPermissions: { [operation]: true } });
      const rename = operation === "updateDisplayName";
      const denied = rename ? labels.editBan : labels.updateName;
      const id = rename ? "test-7" : "test-8";

      // Submit the disabled operation from the tab that still has both forms.
      const confirmation = rename ? confirmEdit : confirmName;
      await confirmation.check();
      await submitAfterRestart(denied);
      await expect(confirmation).not.toBeChecked();
      await expect(status(labels.denied)).toBeFocused();
      assertDeniedTargetUnchanged();

      const page = await context.newPage();
      await page.goto(`/en/admin/${id}`);
      await expect(page.getByRole("button", { exact: true, name: denied })).toHaveCount(0);
      if (rename) {
        await page.getByLabel(messages.Account.name, { exact: true }).fill("Renamed");
      } else {
        await page.getByLabel(labels.newDuration).selectOption("1");
      }
      await page.getByLabel(rename ? labels.confirmName : labels.confirmEditBan).check();
      await page.getByRole("button", { name: rename ? labels.updateName : labels.editBan }).click();
      await expect(page.getByText(labels.success)).toBeVisible();
      equal(
        query(`SELECT name, ban_revision, ban_expires IS NOT NULL FROM "user" WHERE id = '${id}'`),
        rename ? "Renamed|1|f" : "Test 8|2|t",
      );
      equal(events(id), `${operation}:0`);
      await page.close();
    });
  }
  await t.test("a new sign-in invalidates the administrator's previous confirmation", async () => {
    await using server = new AsyncDisposableStack();
    await start(server, "closed", { adminIds: [alex] });
    await using native = await browser.newContext({ baseURL, javaScriptEnabled: false });
    const page = await native.newPage();
    await signInDirectly(page, "alex");
    await page.goto("/en/admin/test-6");
    await page.getByLabel(labels.confirmUnban).check();
    await signInDirectly(await native.newPage(), "alex");
    await page.getByRole("button", { name: labels.unban }).click();
    await expect(page).toHaveURL("/en/account");
    assertDeniedTargetUnchanged();
  });
  equal(query("SELECT DISTINCT actor_id FROM audit_event"), alex);
});
