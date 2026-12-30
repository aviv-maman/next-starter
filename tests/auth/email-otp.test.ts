import { deepStrictEqual, equal, notEqual, ok } from "node:assert/strict";
import { hash, randomBytes } from "node:crypto";
import { once } from "node:events";
import { createServer } from "node:net";
import { createInterface } from "node:readline";
import { test } from "node:test";
import { chromium, expect, type Locator } from "@playwright/test";
import messages from "../../messages/en.json" with { type: "json" };
import { browserURL } from "../env.ts";
import { startPostgres } from "../postgres.ts";
import { application, mockGitHubApproval, signInDirectly } from "./setup.ts";

const origin = browserURL(false);
const send = "/api/auth/email-otp/send-verification-otp";
const verify = "/api/auth/sign-in/email-otp";
const { Account, EmailOtp, Home } = messages;

test("email codes through the production routes and a loopback SMTP receiver", async (t) => {
  await using resources = new AsyncDisposableStack();
  const { query, runtime } = await startPostgres(resources);
  const mail: string[] = [];
  await using smtp = createServer((socket) => {
    let message: string | undefined;
    createInterface({ crlfDelay: Infinity, input: socket }).on("line", (line) => {
      if (message !== undefined) {
        if (line !== ".") {
          message += `${line}\n`;
          return;
        }
        mail.push(message);
        message = undefined;
      } else if (line === "DATA") {
        message = "";
        socket.write("354 Continue\r\n");
        return;
      }
      socket.write("250 OK\r\n");
    });
    socket.write("220 localhost ESMTP\r\n");
  });
  smtp.listen(0, "127.0.0.1");
  await once(smtp, "listening");
  const address = smtp.address();
  ok(address && typeof address === "object");
  const smtpPort = address.port;
  const readCode = async (
    email: string,
    subject: string = messages.Email.signInSubject,
  ): Promise<string> => {
    await expect.poll(() => mail.length).toBe(1);
    const message = mail.shift();
    ok(message);
    ok(message.includes(`To: ${email}`) && message.includes(`Subject: ${subject}`));
    const code = /\b(\d{6})\b/.exec(message)?.[1];
    ok(code);

    return code;
  };

  await using browser = await chromium.launch();
  await using context = await browser.newContext({ baseURL: origin });
  context.setDefaultTimeout(5000);
  const page = await context.newPage();
  const button = (name: string): Locator => page.getByRole("button", { exact: true, name });
  const code = page.getByLabel(EmailOtp.code);
  const account = page.locator("dd code");
  const email = "sam@example.com";
  const alex = "alexander.reallylongaddress.for.testing.reflow@example.com";
  const start = application().createServer(runtime, []);
  const startWithGitHub = application().createServer(runtime);

  await t.test("only an eligible new user can redeem an invitation and sign in once", async () => {
    await using server = new AsyncDisposableStack();
    await start(server, "invitation", { smtpPort });
    await page.goto("/");
    await expect(button(Home.signIn.replace("{provider}", "GitHub"))).toHaveCount(0);
    for (const path of [
      "sign-in/social",
      "link-social",
      "email-otp/reset-password",
      "email-otp/check-verification-otp",
    ]) {
      equal((await page.request.post(`/api/auth/${path}`)).status(), 404);
    }
    const data = { email, type: "sign-in" };
    const headers = { origin, "x-forwarded-for": "192.0.2.5" };
    const ineligible = await page.request.post(send, { data, headers });
    deepStrictEqual(await ineligible.json(), { success: true });
    equal(query("SELECT count(*) FROM verification"), "0");
    for (const type of ["forget-password", "change-email"]) {
      equal((await page.request.post(send, { data: { email, type }, headers })).status(), 400);
    }
    equal((await page.request.post(send, { data, headers })).status(), 429);
    const invitation = randomBytes(32).toString("base64url");
    query(`INSERT INTO invitation (code_hash) VALUES ('${hash("sha256", invitation)}')`);
    const invited = { "invitation-code": invitation, origin, "x-forwarded-for": "192.0.2.6" };
    const requests = await Promise.all([
      page.request.post(send, { data, headers: invited }),
      page.request.post(send, { data: { ...data, email: email.toUpperCase() }, headers: invited }),
    ]);
    for (const response of requests) deepStrictEqual(await response.json(), { success: true });
    const first = await readCode(email);
    query('REVOKE INSERT ON "user" FROM starter_app');
    try {
      const rejected = await page.request.post(verify, {
        data: { email, otp: first },
        headers: invited,
      });
      equal(rejected.status(), 503);
    } finally {
      query('GRANT INSERT ON "user" TO starter_app');
    }
    equal(query('SELECT count(*) FROM "user"'), "0");
    equal(query("SELECT count(*) FROM invitation"), "1");
    await page.getByLabel(EmailOtp.email).fill(email.toUpperCase());
    const field = page.getByLabel(Home.invitationCode);
    await field.fill("invalid");
    await button(EmailOtp.request).click();
    await expect(field).toBeFocused();
    await field.fill(invitation);
    await field.press("Enter");
    await expect(code).toBeFocused();
    const revoked = await readCode(email);
    query("DELETE FROM invitation");
    await code.fill(revoked);
    await button(EmailOtp.confirm).click();
    await expect(page.getByText(EmailOtp.invitation)).toBeVisible();
    await expect(field).toBeFocused();
    await expect(field).toHaveAttribute("aria-invalid", "true");
    await expect(page.getByLabel(EmailOtp.email)).toHaveValue(email.toUpperCase());
    await expect(code).toHaveCount(0);
    equal(query('SELECT count(*) FROM "user"'), "0");
    equal(query("SELECT count(*) FROM session"), "0");
    const replacement = randomBytes(32).toString("base64url");
    query(`INSERT INTO invitation (code_hash) VALUES ('${hash("sha256", replacement)}')`);
    await field.fill(replacement);
    await expect(field).not.toHaveAttribute("aria-invalid", "true");
    await field.press("Enter");
    await expect(code).toBeFocused();
    const otp = await readCode(email);
    ok(!query("SELECT value FROM verification").startsWith(`${otp}:`));
    equal(query("SELECT count(*) FROM invitation"), "1");
    await button(EmailOtp.resend).click();
    await expect(page.getByText(EmailOtp.sent)).toBeVisible();
    await code.fill(otp);
    await button(EmailOtp.confirm).click();
    await page.waitForURL("/account");
    await expect(account).toHaveText(query('SELECT id FROM "user"'));
    await expect(page.getByLabel(Account.name)).toHaveValue(messages.Email.defaultName);
    await expect(page.getByText(EmailOtp.method, { exact: true })).toBeVisible();
    equal(query('SELECT email_verified AND email_otp_enabled FROM "user"'), "t");
    equal(query("SELECT count(*) FROM invitation"), "0");
    equal(query("SELECT count(*) FROM account"), "0");
    equal(
      (await page.request.post(verify, { data: { email, otp }, headers: { origin } })).status(),
      400,
    );
    equal(query("SELECT count(*) FROM session"), "1");
    equal(mail.length, 0);
  });

  await t.test(
    "a stale email-only session can sign in again with registration closed",
    async () => {
      await using server = new AsyncDisposableStack();
      await start(server, "closed", { smtpPort });
      const id = query("SELECT id FROM session");
      query("UPDATE session SET created_at = created_at - interval '15 minutes'");
      await page.goto("/account");
      await expect(button(EmailOtp.reauthenticate)).toBeVisible();
      await button(EmailOtp.reauthenticate).click();
      const otp = await readCode(email);
      const changed = await page.request.post(verify, {
        data: { email, otp },
        headers: { "expected-session-id": "earlier-session", origin },
      });
      equal(changed.status(), 403);
      equal(query("SELECT id FROM session"), id);
      await code.fill(otp);
      await button(EmailOtp.confirm).click();
      await expect(page.getByText(Account.noOtherSessions)).toBeVisible();
      equal(query("SELECT count(*) FROM session"), "1");
      notEqual(query("SELECT id FROM session"), id);
      await button(Account.signOut).click();
      await expect(button(EmailOtp.request)).toBeVisible();
      const data = { email: "new@example.com", type: "sign-in" };
      deepStrictEqual(await (await page.request.post(send, { data, headers: { origin } })).json(), {
        success: true,
      });
      equal(query("SELECT count(*) FROM verification"), "0");
    },
  );

  await t.test("GitHub users can connect email explicitly from two tabs", async () => {
    await using server = new AsyncDisposableStack();
    await startWithGitHub(server, "open", { smtpPort });
    const data = { email: alex, type: "sign-in" };
    const headers = { origin };
    await page.request.post(send, { data, headers });
    const otp = await readCode(alex);
    await signInDirectly(page, "alex");
    await expect(button(EmailOtp.connect)).toBeVisible();
    const id = query("SELECT id FROM session");
    const owner = query("SELECT user_id FROM session");
    const login = await page.request.post(verify, { data: { email: alex, otp }, headers });
    equal(login.status(), 403);
    equal(query("SELECT id FROM session"), id);
    const blocked = await page.request.post(send, { data, headers });
    deepStrictEqual(await blocked.json(), { success: true });
    equal(query("SELECT count(*) FROM verification WHERE identifier LIKE 'sign-in-otp-%'"), "0");
    const connect = { email, type: "email-verification" };
    const current = { "expected-session-id": id, origin, "x-forwarded-for": "192.0.2.22" };
    equal((await page.request.post(send, { data: connect, headers: current })).status(), 403);
    await button(EmailOtp.connect).click();
    const linkCode = await readCode(alex, messages.Email.connectSubject);
    const link = "/api/auth/email-otp/verify-email";
    const confirmation = { email: alex, otp: linkCode };
    const changed = { ...current, "expected-session-id": "earlier-session" };
    equal((await page.request.post(link, { data: confirmation, headers: changed })).status(), 403);
    query("UPDATE session SET created_at = created_at - interval '15 minutes'");
    await code.fill(linkCode);
    await button(EmailOtp.verify).click();
    await expect(page.getByText(Account.reauthWarning)).toBeVisible();
    await expect(button(Account.reauthenticate.replace("{provider}", "GitHub"))).toBeVisible();
    query("UPDATE session SET created_at = created_at + interval '15 minutes'");
    equal(query(`SELECT email_otp_enabled FROM "user" WHERE id = '${owner}'`), "f");
    await page.setExtraHTTPHeaders({ "x-forwarded-for": "192.0.2.24" });
    await page.reload();
    await using other = await context.newPage();
    await other.setExtraHTTPHeaders({ "x-forwarded-for": "192.0.2.25" });
    await other.goto("/account");
    const connectOther = other.getByRole("button", { name: EmailOtp.connect });
    await expect(connectOther).toBeVisible();
    await button(EmailOtp.connect).click();
    let connected: unknown;
    await page.route(
      link,
      async (route) => {
        const response = await route.fetch();
        connected = await response.json();
        await route.fulfill({ response });
      },
      { times: 1 },
    );
    await code.fill(linkCode);
    await button(EmailOtp.verify).click();
    await expect(page.getByText(EmailOtp.method, { exact: true })).toBeVisible();
    deepStrictEqual(connected, { success: true });
    equal((await page.request.post(link, { data: confirmation, headers: current })).status(), 400);

    // An older form can request a new code after the first tab connected email.
    await connectOther.click();
    await other.getByLabel(EmailOtp.code).fill(await readCode(alex, messages.Email.connectSubject));
    const [repeated] = await Promise.all([
      other.waitForResponse(link),
      other.getByRole("button", { name: EmailOtp.verify }).click(),
    ]);
    equal(repeated.status(), 200);
    await expect(other.getByText(EmailOtp.method, { exact: true })).toBeVisible();
    equal(query("SELECT id FROM session"), id);
    await button(Account.signOut).click();
    await page.getByLabel(EmailOtp.email).fill(alex);
    await page.setExtraHTTPHeaders({ "x-forwarded-for": "192.0.2.23" });
    await button(EmailOtp.request).click();
    await code.fill(await readCode(alex));
    await button(EmailOtp.confirm).click();
    await expect(account).toHaveText(owner);
    equal(query('SELECT count(*) FROM "user"'), "2");
    const activity = messages.SecurityActivity;
    await page.getByRole("link", { name: activity.title }).click();
    await expect(page.getByRole("listitem")).toContainText([
      activity.signIn.replace("{method}", EmailOtp.method),
      activity.signOut,
      activity.link.replace("{method}", EmailOtp.method),
      activity.signIn.replace("{method}", "GitHub"),
    ]);
    await expect(page.getByRole("listitem")).toHaveCount(4);
  });

  await t.test("a late GitHub callback preserves the same user's newer session", async () => {
    await using server = new AsyncDisposableStack();
    await startWithGitHub(server, "closed", { smtpPort });
    const original = query("SELECT id FROM session");
    query("UPDATE session SET created_at = created_at - interval '15 minutes'");
    await using github = await context.newPage();
    const approve = await mockGitHubApproval(github, "alex");
    await github.goto("/account");
    const name = Account.reauthenticate.replace("{provider}", "GitHub");
    await github.getByRole("button", { name }).click();
    await expect(approve).toBeVisible();

    // Email replaces the session without overwriting the pending OAuth state cookie.
    await page.goto("/account");
    await button(EmailOtp.reauthenticate).click();
    await code.fill(await readCode(alex));
    await button(EmailOtp.confirm).click();
    await expect(page.getByText(Account.noOtherSessions)).toBeVisible();
    const replacement = query("SELECT id FROM session");
    notEqual(replacement, original);

    await approve.click();
    await expect(github.getByText(Account.reauthFailed)).toBeVisible();
    equal(new URL(github.url()).searchParams.get("error"), "reauthentication_failed");
    equal(query("SELECT count(*) FROM session"), "1");
    equal(query("SELECT id FROM session"), replacement);
  });

  await t.test("email-first users can connect the only OAuth provider in closed mode", async () => {
    await using server = new AsyncDisposableStack();
    await startWithGitHub(server, "closed", { smtpPort });
    const headers = { origin };
    const owner = query(`SELECT id FROM "user" WHERE email = '${email}'`);
    await page.request.post(send, { data: { email, type: "sign-in" }, headers });
    const data = { email, otp: await readCode(email) };
    deepStrictEqual(await (await page.request.post(verify, { data, headers })).json(), {
      success: true,
    });
    await page.goto("/account");
    await expect(account).toHaveText(owner);
    const approve = await mockGitHubApproval(page, "sam");
    await button(Account.connect.replace("{provider}", "GitHub")).click();
    await approve.click();
    await expect(page.getByRole("listitem")).toHaveCount(2);
    await button(Account.signOut).click();
    await expect(button(EmailOtp.request)).toBeVisible();
    await signInDirectly(page, "sam");
    await expect(account).toHaveText(owner);
    equal(query('SELECT count(*) FROM "user"'), "2");
    await button(Account.signOut).click();
    await page.getByLabel(EmailOtp.email).fill(email);
    await button(EmailOtp.request).click();
    const beforeBan = await readCode(email);
    query(`UPDATE "user" SET banned = true WHERE id = '${owner}'`);
    await code.fill(beforeBan);
    await button(EmailOtp.confirm).click();
    await expect(page.getByText(Home.banned)).toBeVisible();
    await expect(code).toHaveCount(0);
    equal(query(`SELECT count(*) FROM session WHERE user_id = '${owner}'`), "0");
  });
});
