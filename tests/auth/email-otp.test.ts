import { deepStrictEqual, equal, notEqual, ok } from "node:assert/strict";
import { hash, randomBytes } from "node:crypto";
import { once } from "node:events";
import { createServer } from "node:net";
import { createInterface } from "node:readline";
import { test } from "node:test";
import { chromium, expect, type Locator, type Page } from "@playwright/test";
import { connect } from "drizzle-orm/postgres";
import { createTransport } from "nodemailer";
import messages from "../../messages/en.json" with { type: "json" };
import shared from "../../messages/en-shared.json" with { type: "json" };
import hebrew from "../../messages/he.json" with { type: "json" };
import { checkAccessibility } from "../accessibility.ts";
import { browserURL } from "../env.ts";
import { startPostgres } from "../postgres.ts";
import { application, mockGitHubApproval, signInDirectly } from "./setup.ts";

const origin = browserURL(false);
const send = "/api/auth/email-otp/send-verification-otp";
const verify = "/api/auth/sign-in/email-otp";
const { Account, EmailOtp, Home } = messages;

test("email codes and security notifications through a loopback SMTP receiver", async (t) => {
  await using resources = new AsyncDisposableStack();
  const { migration, query, runtime } = await startPostgres(resources);
  const mail: string[] = [];
  // Check for late duplicates once the SMTP receiver has closed all its connections.
  t.after(() => equal(mail.length, 0, "Unexpected email"));
  let rejectAfter: Promise<void> | undefined;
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
        if (rejectAfter) {
          void rejectAfter.then(() => socket.end("550 Simulated rejection\r\n"));
          return;
        }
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
  const emailOptions = { emailOtpEnabled: true, smtpPort };
  const mime = createTransport({ buffer: true, newline: "unix", streamTransport: true });
  const readMail = async (email: string, subject: string): Promise<string> => {
    await expect.poll(() => mail.length).toBe(1);
    const message = mail.shift();
    ok(message);
    ok(message.includes(`To: ${email}\n`));
    // Nodemailer encodes non-ASCII subjects and folds long ones across lines.
    const expected = await mime.sendMail({ subject });
    const subjectHeader = /^Subject: .*(?:\n[ \t].*)*/m;
    const header = expected.message.toString().match(subjectHeader)?.[0];
    ok(header);
    equal(message.match(subjectHeader)?.[0], header);

    // Nodemailer uses base64 for Hebrew and soft line breaks for the ASCII code emails.
    const body = message.slice(message.indexOf("\n\n") + 2);

    return /^Content-Transfer-Encoding: base64$/im.test(message)
      ? Buffer.from(body, "base64").toString("utf8")
      : body.replace(/=\n/g, "");
  };
  const checkNotice = async (email: string, method: string): Promise<void> => {
    const subject = messages.Email.methodAddedSubject.replace("{app}", shared.Common.appName);
    const message = await readMail(email, subject);
    ok(message.includes(method) && message.includes("UTC"));
  };
  const checkHebrewNotice = async (email: string, method: string): Promise<void> => {
    const subject = hebrew.Email.methodAddedSubject.replace("{app}", shared.Common.appName);
    const body = await readMail(email, subject);
    ok(body.includes(`נוסף אמצעי כניסה לחשבון שלך: ${method}.`));
  };
  const saveHebrewEmailLanguage = async (page: Page): Promise<void> => {
    await expect(page).toHaveURL("/en/account");
    await page.getByRole("combobox", { name: Account.emailLanguage }).selectOption("he");
    await page.getByRole("button", { name: Account.emailLanguageSave }).click();
    await expect(page.getByText(Account.emailLanguageSaved)).toBeVisible();
    await page.context().clearCookies({ name: "NEXT_LOCALE" });
  };
  const readCode = async (
    email: string,
    subject: string = messages.Email.signInSubject,
    expectedBody?: string,
  ): Promise<string> => {
    const message = await readMail(email, subject);
    const code = /\b(\d{6})\b/.exec(message)?.[1];
    ok(code);
    // Keep the code out of assertion diagnostics.
    if (expectedBody) ok(message.trim() === expectedBody.replace("{otp}", code));

    return code;
  };

  await using browser = await chromium.launch();
  await using context = await browser.newContext({ baseURL: origin });
  context.setDefaultTimeout(5000);
  const page = await context.newPage();
  const button = (name: string): Locator => page.getByRole("button", { exact: true, name });
  // Failed assertions on a locator can print the input's value.
  const expectFocused = (field: Locator): Promise<void> =>
    expect.poll(() => field.evaluate((input) => input === document.activeElement)).toBe(true);
  const emailField = page.getByLabel(EmailOtp.email);
  const code = page.getByLabel(EmailOtp.code);
  const account = page.locator("dd code");
  const email = "sam@example.com";
  const alex = "alexander.reallylongaddress.for.testing.reflow@example.com";
  const start = application().createServer(runtime, []);
  const startWithGitHub = application().createServer(runtime);

  await t.test(
    "changing languages restarts code entry without carrying over an invitation",
    async () => {
      await using server = new AsyncDisposableStack();
      await start(server, "invitation", emailOptions);
      await using visitor = await browser.newPage({ baseURL: origin });
      await visitor.route(`**${send}`, (route) => route.fulfill({ json: { success: true } }));
      await visitor.goto("/en");
      await visitor.getByLabel(Home.invitationCode).fill("a".repeat(43));
      await visitor.getByLabel(EmailOtp.email).fill(email);
      await visitor.getByRole("button", { name: EmailOtp.request }).click();
      await visitor.getByLabel(EmailOtp.code).fill("012345");
      await visitor.getByRole("link", { name: "עברית" }).click();
      await expect(visitor).toHaveURL("/he");
      await expect(visitor.locator('input[name="otp"]')).toHaveCount(0);
      for (const name of ["invitationCode", "email"]) {
        ok((await visitor.locator(`input[name="${name}"]`).inputValue()) === "");
      }
    },
  );

  await t.test(
    "Hebrew registration, resend and reauthentication follow the page",
    async (subtest) => {
      await using server = new AsyncDisposableStack();
      await start(server, "open", emailOptions);
      await using visitor = await browser.newPage({ baseURL: origin, locale: "en-US" });
      const address = "reader@example.com";
      const { Email, EmailOtp } = hebrew;
      const field = visitor.getByLabel(EmailOtp.code);
      const click = (name: string): Promise<void> => visitor.getByRole("button", { name }).click();
      const read = (): Promise<string> => readCode(address, Email.signInSubject, Email.signInBody);
      subtest.after(() => {
        query(`DELETE FROM "user" WHERE email = '${address}';
        DELETE FROM verification WHERE identifier = 'sign-in-otp-${address}'`);
      });

      await visitor.goto("/he");
      // Another tab can change the cookie while this page stays in Hebrew.
      await visitor.context().addCookies([{ name: "NEXT_LOCALE", url: origin, value: "en" }]);
      await visitor.getByLabel(EmailOtp.email).fill(address);
      await click(EmailOtp.request);
      const first = await read();
      await field.fill(first === "000000" ? "000001" : "000000");
      await click(EmailOtp.confirm);
      await expect(visitor.getByText(EmailOtp.failed)).toBeVisible();
      query(`UPDATE verification SET created_at = created_at - interval '1 minute'
        WHERE identifier = 'sign-in-otp-${address}'`);
      await click(EmailOtp.resend);
      await field.fill(await read());
      await click(EmailOtp.confirm);
      await expect(visitor).toHaveURL("/he/account");
      await expect(visitor.getByLabel(hebrew.Account.name)).toHaveValue(Email.defaultName);

      query("UPDATE session SET created_at = created_at - interval '15 minutes'");
      await visitor.reload();
      await click(EmailOtp.reauthenticate);
      await field.fill(await read());
      await click(EmailOtp.confirm);
      await expect(visitor.getByText(hebrew.Account.noOtherSessions)).toBeVisible();
      await expect(visitor).toHaveURL("/he/account");
    },
  );

  for (const locale of ["en", "he"] as const) {
    const title =
      locale === "en"
        ? "linking email on an English page sends the saved Hebrew alert"
        : "a Hebrew connection code leaves the default security alert in English";
    await t.test(title, async (subtest) => {
      await using server = new AsyncDisposableStack();
      await startWithGitHub(server, "open", emailOptions);
      await using visitor = await browser.newPage({ baseURL: origin, locale: "en-US" });
      const { Email, EmailOtp } = locale === "en" ? messages : hebrew;
      subtest.after(() => {
        query(`DELETE FROM "user" WHERE email = '${alex}'`);
      });
      await signInDirectly(visitor, "alex");
      if (locale === "en") await saveHebrewEmailLanguage(visitor);
      else await visitor.goto("/he/account");

      await visitor.getByRole("button", { name: EmailOtp.connect }).click();
      const otp = await readCode(alex, Email.connectSubject, Email.connectBody);
      await visitor.getByLabel(EmailOtp.code).fill(otp);
      await visitor.getByRole("button", { name: EmailOtp.verify }).click();
      await expect(visitor.getByText(EmailOtp.method, { exact: true })).toBeVisible();
      await expect(visitor).toHaveURL(`/${locale}/account`);
      if (locale === "en") await checkHebrewNotice(alex, hebrew.EmailOtp.method);
      else await checkNotice(alex, messages.EmailOtp.method);
    });
  }

  await t.test(
    "changing the sign-in address invalidates outstanding codes and keeps email access",
    async (subtest) => {
      await using server = new AsyncDisposableStack();
      await start(server, "open", emailOptions);
      await using visitor = await browser.newPage({ baseURL: origin });
      const old = "original@example.org";
      const newEmail = "new-address@example.org";
      const headers = { origin };
      const request = "/api/auth/email-otp/request-email-change";
      const confirm = "/api/auth/email-otp/change-email";
      subtest.after(() => {
        query(`DELETE FROM "user" WHERE email IN ('${old}', '${newEmail}');
        DELETE FROM verification WHERE identifier LIKE '%@example.org'`);
      });
      const login = async (email: string): Promise<void> => {
        const data = { email, type: "sign-in" };
        equal(
          (
            await visitor.request.post(send, {
              data,
              headers: { origin, "x-forwarded-for": "192.0.2.61" },
            })
          ).status(),
          200,
        );
        const response = await visitor.request.post(verify, {
          data: { email, otp: await readCode(email) },
          headers,
        });
        equal(response.status(), 200);
      };
      await login(old);
      const owner = query('SELECT id FROM "user"');
      const current = { "expected-session-id": query("SELECT id FROM session"), origin };
      const post = async (path: string, otp?: string): Promise<number> =>
        (await visitor.request.post(path, { data: { newEmail, otp }, headers: current })).status();
      equal(await post(request), 200);
      const proof = await readCode(old, messages.Email.currentSubject, messages.Email.currentBody);
      equal(await post(request, proof), 200);
      const replacement = await readCode(
        newEmail,
        messages.Email.changeSubject,
        messages.Email.changeBody,
      );
      equal(await post(request, proof), 400);
      const issue = async (email: string): Promise<string> => {
        equal(
          (
            await visitor.request.post(send, { data: { email, type: "sign-in" }, headers })
          ).status(),
          200,
        );
        return readCode(email);
      };
      const oldCode = await issue(old);
      const newCode = await issue(newEmail);
      const codes = "SELECT count(*) FROM verification WHERE identifier LIKE 'sign-in-otp-%'";
      equal(query(codes), "2");
      await using guest = await browser.newContext({ baseURL: origin });
      const db = await connect({ ssl: false, url: migration });
      resources.defer(() => db.end());
      const { pending } = await db.transaction(async (tx) => {
        await tx.query("SELECT pg_advisory_xact_lock(1581)");
        const attempt = (email: string, otp: string) =>
          guest.request.post(verify, {
            data: { email, otp },
            headers: { origin, "x-forwarded-for": "192.0.2.62", "x-test-pause-otp": "1" },
          });
        const pending = Promise.all([
          attempt(newEmail, newCode),
          attempt(old, oldCode === "000000" ? "000001" : "000000"),
        ]);
        const waiting =
          "SELECT count(*) FROM pg_locks WHERE locktype = 'advisory' AND objid = 1581 AND NOT granted";
        await expect.poll(() => query(waiting)).toBe("2");
        equal(query(codes), "0");
        equal(await post(confirm, replacement), 200);

        return { pending };
      });
      const [signIn, wrongGuess] = await pending;
      await readMail(old, messages.Email.changedSubject.replace("{app}", shared.Common.appName));
      deepStrictEqual(
        {
          codes: query(codes),
          original: query(
            `SELECT count(*) FROM session WHERE id = '${current["expected-session-id"]}'`,
          ),
          sessions: query(`SELECT count(*) FROM session WHERE user_id = '${owner}'`),
          signIn: signIn.status(),
          wrongGuess: wrongGuess.status(),
        },
        { codes: "0", original: "1", sessions: "1", signIn: 400, wrongGuess: 400 },
      );
      await login(newEmail);
      equal(query('SELECT id FROM "user"'), owner);
      await visitor.goto("/en/account/activity");
      await expect(
        visitor.getByText(messages.SecurityActivity.changeEmail, { exact: false }),
      ).toBeVisible();
    },
  );

  await t.test("only an eligible new user can redeem an invitation and sign in once", async () => {
    await using server = new AsyncDisposableStack();
    await start(server, "invitation", emailOptions);
    await page.goto("/en?error=access_denied");
    const cancelled = page.getByText(Home.cancelled, { exact: true });
    await expect(cancelled).toBeVisible();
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
    // An unsupported locale still delivers the default English code.
    const invited = {
      "invitation-code": invitation,
      origin,
      "x-auth-locale": "fr",
      "x-forwarded-for": "192.0.2.6",
    };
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
    await emailField.fill(email.toUpperCase());
    const field = page.getByLabel(Home.invitationCode);
    const invitationField = (description: string): Locator =>
      page.getByRole("textbox", { description, exact: true, name: Home.invitationCode });
    await field.fill("invalid");
    await button(EmailOtp.request).click();
    await expectFocused(field);
    await checkAccessibility(page, "email entry with an invalid invitation");
    await field.fill(invitation);
    await field.press("Enter");
    await expectFocused(code);
    await checkAccessibility(page, "email code confirmation");
    const revoked = await readCode(email);
    query("DELETE FROM invitation");
    await code.fill(revoked);
    await button(EmailOtp.confirm).click();
    await expect(page.getByText(EmailOtp.invitation)).toBeVisible();
    await expectFocused(field);
    await expect.poll(() => field.getAttribute("aria-invalid")).toBe("true");
    await expect(invitationField(`${Home.invitationHint} ${EmailOtp.invitation}`)).toHaveCount(1);
    await expect(
      page.getByRole("textbox", { description: "", exact: true, name: EmailOtp.email }),
    ).toHaveCount(1);
    ok((await emailField.inputValue()) === email.toUpperCase());
    await expect(code).toHaveCount(0);
    equal(query('SELECT count(*) FROM "user"'), "0");
    equal(query("SELECT count(*) FROM session"), "0");
    const replacement = randomBytes(32).toString("base64url");
    query(`INSERT INTO invitation (code_hash) VALUES ('${hash("sha256", replacement)}')`);
    await field.fill(replacement);
    await expect.poll(() => field.getAttribute("aria-invalid")).toBeNull();
    await expect(invitationField(Home.invitationHint)).toHaveCount(1);
    await expect(cancelled).toHaveCount(0);
    await field.press("Enter");
    await expectFocused(code);
    const otp = await readCode(email);
    ok(!query("SELECT value FROM verification").startsWith(`${otp}:`));
    equal(query("SELECT count(*) FROM invitation"), "1");
    await button(EmailOtp.resend).click();
    await expect(page.getByText(EmailOtp.sent)).toBeVisible();
    await code.fill(otp);
    await button(EmailOtp.confirm).click();
    await page.waitForURL("/en/account");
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
      await start(server, "closed", emailOptions);
      const id = query("SELECT id FROM session");
      query("UPDATE session SET created_at = created_at - interval '15 minutes'");
      await page.goto("/en/account");
      await expect(button(EmailOtp.reauthenticate)).toBeVisible();
      await checkAccessibility(page, "email reauthentication");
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
      await emailField.fill(data.email);
      await emailField.press("Enter");
      await expectFocused(code);
      await button(EmailOtp.different).press("Enter");
      await expectFocused(emailField);
      ok((await emailField.inputValue()) === data.email);
      equal(query("SELECT count(*) FROM verification"), "0");
    },
  );

  await t.test("GitHub users can connect email explicitly from two tabs", async () => {
    await using server = new AsyncDisposableStack();
    await startWithGitHub(server, "open", emailOptions);
    const data = { email: alex, type: "sign-in" };
    const headers = { origin };
    // Without X-Auth-Locale, code emails use English even when both browser hints prefer Hebrew.
    await page.request.post(send, {
      data,
      headers: { "accept-language": "he", cookie: "NEXT_LOCALE=he", origin },
    });
    const otp = await readCode(alex, messages.Email.signInSubject, messages.Email.signInBody);
    await signInDirectly(page, "alex");
    await expect(button(EmailOtp.connect)).toBeVisible();
    const id = query("SELECT id FROM session");
    const owner = query("SELECT user_id FROM session");
    const login = await page.request.post(verify, { data: { email: alex, otp }, headers });
    equal(login.status(), 400);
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
    await other.goto("/en/account");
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
    await checkNotice(alex, EmailOtp.method);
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
    await emailField.fill(alex);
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
    await startWithGitHub(server, "closed", emailOptions);
    const original = query("SELECT id FROM session");
    query("UPDATE session SET created_at = created_at - interval '15 minutes'");
    await using github = await context.newPage();
    const approve = await mockGitHubApproval(github, "alex");
    await github.goto("/en/account");
    const name = Account.reauthenticate.replace("{provider}", "GitHub");
    await github.getByRole("button", { name }).click();
    await expect(approve).toBeVisible();

    // Email replaces the session without overwriting the pending OAuth state cookie.
    await page.goto("/en/account");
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
    await startWithGitHub(server, "closed", emailOptions);
    const headers = { origin };
    const owner = query(`SELECT id FROM "user" WHERE email = '${email}'`);
    await page.request.post(send, { data: { email, type: "sign-in" }, headers });
    const data = { email, otp: await readCode(email) };
    deepStrictEqual(await (await page.request.post(verify, { data, headers })).json(), {
      success: true,
    });
    await page.goto("/en/account");
    await expect(account).toHaveText(owner);
    await saveHebrewEmailLanguage(page);
    const approve = await mockGitHubApproval(page, "sam");
    // The callback must finish while the mail server is still withholding its answer.
    const release = Promise.withResolvers<void>();
    rejectAfter = release.promise;
    try {
      await button(Account.connect.replace("{provider}", "GitHub")).click();
      await approve.click();
      await expect(page.getByRole("listitem")).toHaveCount(2);
      await checkHebrewNotice(email, "GitHub");
    } finally {
      rejectAfter = undefined;
      release.resolve();
    }
    await button(Account.signOut).click();
    await expect(button(EmailOtp.request)).toBeVisible();
    await signInDirectly(page, "sam");
    await expect(account).toHaveText(owner);
    equal(query('SELECT count(*) FROM "user"'), "2");
    await button(Account.signOut).click();
    await emailField.fill(email);
    await button(EmailOtp.request).click();
    const beforeBan = await readCode(email);
    query(`UPDATE "user" SET banned = true WHERE id = '${owner}'`);
    await code.fill(beforeBan);
    await button(EmailOtp.confirm).click();
    await expect(page.getByText(Home.banned)).toBeVisible();
    await expect(code).toHaveCount(0);
    equal(query(`SELECT count(*) FROM session WHERE user_id = '${owner}'`), "0");
  });

  const oauth = application().createServer(runtime, ["github", "google"]);
  await using oauthServer = new AsyncDisposableStack();
  await oauth(oauthServer, "closed", { smtpPort });
  const linkGoogle = async (identity: "alex" | "sam"): Promise<void> => {
    const session = query("SELECT id FROM session");
    const response = await page.request.post("/api/auth/link-social", {
      data: { callbackURL: "/en/account", provider: "google" },
      headers: { "expected-session-id": session, origin },
    });
    equal(response.status(), 200);
    const state = new URL((await response.json()).url).searchParams.get("state");
    ok(state);
    const callback = new URLSearchParams({ code: identity, state });
    await page.goto(`/api/auth/callback/google?${callback}`);
    await expect(page.getByRole("listitem")).toHaveCount(2);
  };

  await t.test("a verified Google profile cannot trigger mail to an unverified owner", async () => {
    query(`UPDATE "user" SET banned = false WHERE email = '${email}'`);
    await signInDirectly(page, "sam");
    query(`UPDATE "user" SET email_verified = false WHERE email = '${email}'`);
    await linkGoogle("sam");
    await button(Account.signOut).click();
    await expect(button(Home.signIn.replace("{provider}", "GitHub"))).toBeVisible();
    equal(mail.length, 0);
  });

  await t.test("SMTP sends an English notice even if preferences and history fail", async () => {
    await signInDirectly(page, "alex");
    equal((await page.request.post(send)).status(), 404);
    query(`REVOKE INSERT (action) ON security_event FROM starter_app;
      REVOKE SELECT ON user_preferences FROM starter_app`);
    try {
      await linkGoogle("alex");
      await expect(page.getByText(Account.emailLanguageUnavailable)).toBeVisible();
      await expect(page.getByRole("combobox", { name: Account.emailLanguage })).toHaveCount(0);
      await checkNotice(alex, "Google");
    } finally {
      query(`GRANT INSERT (action) ON security_event TO starter_app;
        GRANT SELECT ON user_preferences TO starter_app`);
    }
  });

  await t.test(
    "changing email preserves provider identities with email sign-in disabled",
    async () => {
      const options = (address: string) => ({
        baseURL: origin,
        extraHTTPHeaders: { "x-forwarded-for": address },
      });
      await using visitor = await browser.newPage(options("192.0.2.51"));
      await using other = await browser.newPage(options("192.0.2.52"));
      query(`DELETE FROM "user" WHERE email = '${alex}';
        INSERT INTO "user" (id, email, name, email_verified, email_otp_enabled)
          VALUES ('smtp-owner', '${alex}', 'Alex', true, false);
        INSERT INTO account (id, provider_id, account_id, user_id, updated_at) VALUES
          ('smtp-github', 'github', '123', 'smtp-owner', now()),
          ('smtp-google', 'google', 'alex', 'smtp-owner', now())`);
      await signInDirectly(other, "alex");
      const owner = query(`SELECT id FROM "user" WHERE email = '${alex}'`);
      const otherId = query(
        `SELECT id FROM session WHERE user_id = '${owner}' ORDER BY created_at DESC LIMIT 1`,
      );
      await signInDirectly(visitor, "alex");
      const identities = `SELECT provider_id, account_id FROM account WHERE user_id = '${owner}' ORDER BY provider_id`;
      const providers = ["github|123", "google|alex"];
      deepStrictEqual(query(identities).split(/\r?\n/), providers);
      const session = query(
        `SELECT id FROM session WHERE user_id = '${owner}' AND id <> '${otherId}' ORDER BY created_at DESC LIMIT 1`,
      );
      const headers = { "expected-session-id": session, origin, "x-auth-locale": "he" };
      const newEmail = "replacement@example.org";
      const request = "/api/auth/email-otp/request-email-change";
      const confirm = "/api/auth/email-otp/change-email";
      const post = async (path: string, otp?: string, destination = newEmail): Promise<number> =>
        (
          await visitor.request.post(path, { data: { newEmail: destination, otp }, headers })
        ).status();
      const stale = { ...headers, "expected-session-id": otherId, "x-forwarded-for": "192.0.2.53" };
      equal(
        (await visitor.request.post(request, { data: { newEmail }, headers: stale })).status(),
        403,
      );
      query(
        `UPDATE session SET created_at = created_at - interval '15 minutes' WHERE id = '${session}'`,
      );
      equal(
        (
          await visitor.request.post(request, {
            data: { newEmail },
            headers: { ...headers, "x-forwarded-for": "192.0.2.54" },
          })
        ).status(),
        403,
      );
      query(
        `UPDATE session SET created_at = created_at + interval '15 minutes' WHERE id = '${session}'`,
      );
      equal(await post(request), 200);
      const current = await readCode(alex, hebrew.Email.currentSubject, hebrew.Email.currentBody);
      equal(await post(request, current, "different@example.org"), 400);
      ok(
        query(
          "SELECT value FROM verification WHERE identifier LIKE 'email-verification-otp-%'",
        ).endsWith(":1"),
      );
      equal(await post(request, current), 200);
      const next = await readCode(newEmail, hebrew.Email.changeSubject, hebrew.Email.changeBody);
      const saved = `SELECT email, email_verified, email_otp_enabled FROM "user" WHERE id = '${owner}'`;
      equal(query(saved), `${alex}|t|f`);
      equal(
        (
          await other.request.post(confirm, { data: { newEmail, otp: next }, headers: stale })
        ).status(),
        400,
      );
      equal(await post(confirm, next === "000000" ? "000001" : "000000"), 400);
      const outstanding = "SELECT count(*) FROM verification WHERE id IN ('old-code', 'new-code')";
      query(`INSERT INTO verification (id, identifier, value, expires_at) VALUES
        ('old-code', 'sign-in-otp-${alex}', 'unused:0', now() + interval '5 minutes'),
        ('new-code', 'sign-in-otp-${newEmail}', 'unused:0', now() + interval '5 minutes')`);

      // Fail cleanup only after the plugin has consumed the code and updated the address.
      query(`CREATE FUNCTION fail_cleanup() RETURNS trigger LANGUAGE plpgsql AS $fail$
        BEGIN
          IF EXISTS (SELECT FROM "user" WHERE email = '${newEmail}') THEN
            RAISE EXCEPTION 'simulated verification cleanup failure';
          END IF;
          RETURN NULL;
        END $fail$;
        CREATE TRIGGER fail_cleanup BEFORE DELETE ON verification
        FOR EACH STATEMENT EXECUTE FUNCTION fail_cleanup()`);
      try {
        const failure = await visitor.request.post(confirm, {
          data: { newEmail, otp: next },
          headers: { ...headers, "x-forwarded-for": "192.0.2.56" },
        });
        equal(failure.status(), 500);
        equal(query(outstanding), "2");
        equal(query(saved), `${alex}|t|f`);
        equal(
          query(
            `SELECT count(*) FROM security_event WHERE action = 'changeEmail' AND user_id = '${owner}'`,
          ),
          "0",
        );
        equal(mail.length, 0);
      } finally {
        query("DROP TRIGGER fail_cleanup ON verification; DROP FUNCTION fail_cleanup()");
      }
      const outcomes = await Promise.all([post(confirm, next), post(confirm, next)]);
      // The losing request can see a consumed code or an already changed owner.
      equal(outcomes.filter((status) => status === 200).length, 1);
      ok(outcomes.every((status) => [200, 400, 403].includes(status)));
      equal(query(saved), `${newEmail}|t|f`);
      equal(query(outstanding), "0");
      deepStrictEqual(query(identities).split(/\r?\n/), providers);
      equal(
        query(
          `SELECT count(*) FROM security_event WHERE action = 'changeEmail' AND user_id = '${owner}'`,
        ),
        "1",
      );
      const subject = messages.Email.changedSubject.replace("{app}", shared.Common.appName);
      ok((await readMail(alex, subject)).includes("UTC"));
      equal((await visitor.request.post(send)).status(), 404);
      equal((await visitor.request.post(verify)).status(), 404);
      await using returning = await browser.newPage(options("192.0.2.55"));
      await signInDirectly(returning, "alex");
      await expect(returning).toHaveURL("/en/account");
      equal(query(saved), `${newEmail}|t|f`);
    },
  );
});
