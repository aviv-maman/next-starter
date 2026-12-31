# Testing and delivery

## Development commands

Run `npm run dev` to develop. Use `npm run check` for lint, type checks and unit tests, or
`npm run test:unit` for the Node unit tests alone. Before review, run all four commands in order.

```sh
npm run check
npm run test:db
npm run test:auth
npm run test:e2e
```

## Git hooks

Run `npm run hooks:install` once per clone. If it detects a conflict, inspect
`git config --show-origin --get core.hooksPath`. Keep your existing hooks until you decide how to
combine them. Commit on a feature branch.

## Pull request titles

Follow [the validator](../scripts/check-subject.ts). Use `type(scope): Description` with a lowercase
kebab-case scope, optional `!` before the colon and an uppercase English initial. Limit the title to
100 characters with no trailing space or final period. Git-generated exemptions apply only to
commits.

Allowed types are `feat`, `fix`, `docs`, `style`, `refactor`, `perf`, `test`, `build`, `ci`, `chore`
and `revert`.

In PowerShell, validate the proposed title before opening a PR. Stop on failure.

```powershell
$env:PR_TITLE = "fix(web): Restore keyboard focus"
node scripts/check-subject.ts
```

Verify the published title after creation and before squash merging. GitHub edits bypass this local
check.

## Verification

Test important behavior, security boundaries and real regressions. Keep setup small. Use synthetic
credentials and disposable databases. Verify authorization on the server.

[CI](../.github/workflows/ci.yml) runs the same commands. It prepares PostgreSQL after `check`
passes and installs Chromium and WebKit after the database tests pass. Local `npm run test:e2e` also
covers Firefox and emulated mobile Chrome. Filter by path with `npm run test:e2e -- tests/errors`.

Run `npm run test:db` as a non-root user with
[PostgreSQL 19](06-configuration.md#prepare-postgresql) and `openssl` on `PATH`. Both `test:db` and
`test:auth` check the major version of `postgres`, `initdb`, `pg_ctl` and `psql` before starting a
cluster. The [database test](../tests/database.test.ts) creates a temporary loopback cluster and its
own credentials. It applies migrations twice, checks provider identity ownership and exercises the
runtime role and pool. Concurrent email confirmations must connect the address only once. It counts
driver calls after setup to verify that a successful session lookup and a provider account lookup
each load their user in one `SELECT`. Both the application and migration commands must reject
untrusted and mismatched certificates. These checks cover the test grants. The suite checks
permissions for both event tables, the latest 20 personal events and the ordering of events with
matching timestamps. Cleanup must remove invitations at expiry and keep both kinds of events at the
retention cutoff. Verify each deployment's grants separately.

Run `npm run test:auth` with the same tools and Playwright Chromium, WebKit and locally Firefox. The
[auth tests](../tests/auth/) run serially in one Node process. They share one temporary production
build per run. Each integration suite starts its own PostgreSQL cluster and Next.js server with
fresh credentials. The [startup test](../tests/auth/startup.test.ts) checks once that invalid
registration settings stop the server without exposing the invalid value.

The [authentication test](../tests/auth/auth.test.ts) covers GitHub sign-in and account settings. It
simulates GitHub authorization in the browser and intercepts the server's GitHub requests. It
exercises the real callback, session response privacy, renewal, delayed responses, account changes,
revocation, expiry cleanup, registration restrictions and HTTP rate limits without GitHub
credentials. Chromium and WebKit check that open tabs reflect sign-in, a new sign-in time for the
same user, account switching and sign-out. Chromium tests overlapping sign-ins by delaying the
account refresh in one case and the browser's session check in another. It also checks that losing
the cookie without a notification lets the signed-out home page load. Tests that deny session
deletion or insertion intentionally log fixed failure messages.

The same suite checks the display name limit at 100 and 101 Unicode code points, keyboard focus,
pending feedback, retry after denied session reads and profile writes, and persistence after GitHub
sign-in. With JavaScript disabled, a successful save renders the full name and confirmation. A
failed session read hides the profile and offers a fresh page load. A stale form stays open while a
second tab signs in as another user. Submitting that form must leave both names unchanged. An
expired session must also prevent a save.

The [account linking test](../tests/auth/linking.test.ts) exercises both sign-in orders with
[simulated providers](../tests/oauth.ts). It checks invitations, duplicate prevention, verified
emails, session freshness through the callback, replacement and revocation, provider email changes
and a Google-only deployment. Signing in again must preserve the account even when the user selects
another provider identity. Each provider must reach the same user after an explicit connection.

The [email suite](../tests/auth/email-otp.test.ts) uses a loopback SMTP receiver and Chromium. It
checks concurrent requests, single use, recovery from a revoked invitation, rollback, session
replacement, bans, response privacy and explicit connections in both directions. Two tabs verify
that a delayed GitHub callback cannot replace the same user's newer email sign-in.

The suite checks the recipient and method for each
[security notification](04-authentication.md#security-notifications). A verified Google profile
cannot trigger a notification to an unverified local address. GitHub linking finishes while SMTP
delays and then rejects the notification. Google linking still sends a notification when email
sign-in is disabled and the activity insert fails. No messages leave the test machine.

The [personal session suite](../tests/auth/sessions.test.ts) checks individual and bulk sign-out,
keyboard focus, profile drafts and browser response privacy in Chromium, WebKit and locally in
Firefox. Each browser also delays application scripts with JavaScript enabled and checks that the
save-first warning appears before a native sign-out. With JavaScript disabled, each browser saves a
name and submits a bulk sign-out. After both success and denied deletion, a new session must survive
reloading the result. Each browser also checks the exact 15-minute limit and saving a name before
returning to GitHub. Chromium checks retries after denied session reads and deletes and native
submissions across account changes. The database suite verifies that a single delete preserves the
current session, expired rows and other users' sessions, even when a sign-in replaces the request's
session between authorization and deletion.

The authentication suites also check
[personal activity](04-authentication.md#personal-security-activity). The list shows the signed-in
user's successful sign-ins, connections and sign-outs. Session renewal adds no sign-in. Two
simultaneous sign-outs of one session must record a single event. Two tabs confirming separate codes
for the same email address must also record one connection. Denying access to personal activity must
leave sign-in and sign-out working. A separate test holds a table lock until sign-out finishes and
checks that no blocked activity insert remains.

The [invitation tests](../tests/auth/invitations.test.ts) check issuance and revocation with the
operator role, registration mode changes during GitHub authorization, expiry, cancellation,
concurrent claims, rollback and retry after a session failure. The expiry test holds an invitation
row until the database deadline passes while the isolated application clock lags behind.

The [administration suite](../tests/auth/admin.test.ts) uses synthetic users. Chromium checks
operator assignment, stale forms after a restart, closed plugin routes, pagination, clearing
filters, session privacy, revocation, bans and recovery. It checks that an older sign-in hides
session details and that stale or replaced sessions cannot apply a moderation change. Two tabs
verify that a stale unban leaves a newer ban in place. A frozen application clock checks the exact
expiry instant and the following millisecond. Two checks hold the user row while GitHub sign-in
tries to issue a session or clear an expired ban. The suite verifies the administrator, target,
action and session count in the audit log. Denying session deletion or audit insertion during a ban
rolls back the change and intentionally produces a fixed diagnostic. The suite checks the saved
reason and expiry after revoking sessions between a failed ban and its retry, with both edited and
untouched drafts.

Only the disposable auth build lets the test server change administrator permissions between
restarts. The suite enables each optional edit independently and checks that only the permitted edit
succeeds and adds an audit event. It also checks stale names, ban revisions, preserved expiry dates
and open forms after permission changes. The database suite verifies that failed audit inserts roll
back both edits and that unchanged or expired targets create no events. It holds the user row lock
and advances the application clock to check that a temporary edit gets its full duration and that a
ban expiring during the wait stays expired.

CI selects `/usr/lib/postgresql/19/bin` on Ubuntu 26.04. If the server or client is missing, CI
installs the versioned packages from the
[PostgreSQL APT repository](https://www.postgresql.org/download/linux/ubuntu/). The workflow prints
the server version and uses the same disposable clusters as local tests.

### Accessibility

`npm run test:auth` and `npm run test:e2e` run
[`@axe-core/playwright`](https://playwright.dev/docs/accessibility-testing) in Chromium. The
[scan helper](../tests/accessibility.ts) checks the rendered page against automated WCAG A and AA
rules through 2.2. Violations fail the test. Investigate incomplete rules manually on the named
screen. Avoid blanket exclusions. Keep form values, account details and raw scan results out of
logs.

The browser suite covers the signed-out home page, a sign-in error, the missing page and both error
boundaries. The authentication suite reuses its sessions to check email entry and code confirmation,
reauthentication, account and session controls, security activity, the admin directory and
moderation forms. When adding a flow, wait for the relevant controls or feedback to appear before
scanning. Keep keyboard, focus, accessible description and ARIA snapshot checks alongside scans.

The [menu tests](../tests/e2e/accessibility.spec.ts) check keyboard edits, text sizes at 320 CSS
pixels, combined settings, system changes, blocked or malformed cookies, delayed refreshes,
navigation, reload, cross-tab changes and reset. The administration suite checks that the longest
duration and session choices fit at 320 CSS pixels with enlarged, spaced text. Only the disposable
browser build includes the [test page](../tests/e2e/accessibility-page.tsx) that reads the live
values from `useAccessibility()`. The [home page tests](../tests/e2e/home.spec.ts) check first
render and invalid preferences with JavaScript disabled.

Before release, check the same flows manually with synthetic accounts, both with default settings
and with [accessibility preferences](01-architecture.md#accessibility-preferences) enabled.

- Use only the keyboard to move forward and backward, submit forms and recover from errors. Check
  that focus stays visible and moves to a useful place when a control disappears. Choosing another
  email address should return focus to the email field and preserve the address.
- Follow the [ARIA keyboard guidance](https://www.w3.org/WAI/ARIA/apg/practices/keyboard-interface/)
  when checking the skip link and menu. Open, change, reset and close the controls without losing
  focus. Check the enlarged cursor on a device with a mouse.
- With a screen reader, check labels, instructions, errors, pending states and confirmations. Verify
  that navigation and error recovery announce the destination once.
- Paste the entire email
  [code](https://www.w3.org/WAI/WCAG22/Understanding/accessible-authentication-minimum.html) in one
  action, including a leading zero. Check that the code can be corrected and submitted.
- Check [reflow at 320 CSS pixels](https://www.w3.org/WAI/WCAG22/Understanding/reflow.html) with
  browser zoom at 400% from a 1280-pixel viewport. Try
  [200% text](https://www.w3.org/WAI/WCAG22/Understanding/resize-text.html) and
  [custom text spacing](https://www.w3.org/WAI/WCAG22/Understanding/text-spacing.html). Repeat with
  a larger default browser font. Check long addresses, messages and controls for clipping, overlap
  and horizontal scrolling. Reset should restore the visitor's original size.
- Enable forced colors and reduced motion. Check that focus, links, errors and control states remain
  distinguishable and that nonessential motion stops.

Automated checks alone cannot establish conformance. Follow the
[GOV.UK testing guide](https://design-system.service.gov.uk/accessibility/accessibility-strategy/)
and include feedback from people who use assistive technology.

### Test server ports

[Playwright](../playwright.config.ts) builds isolated copies of the app and error fixture. Import
`test` from the [error fixture](../tests/errors/fixture.ts) in error specs. Both apps start even for
a filtered run.

| Command or runner            | App  | Error fixture |
| ---------------------------- | ---- | ------------- |
| `npm run test:auth`          | 3101 | Unused        |
| `npm run test:e2e`           | 3099 | 3100          |
| Direct Playwright or VS Code | 3101 | 3102          |

Auth and editor tests both default to port 3101. To run them together, open a separate PowerShell
terminal and set `$env:E2E_WEB_PORT = "3103"` before running `npm run test:auth`. Leave the editor
on its defaults. The setting applies to subsequent commands in that terminal. Playwright uses the
selected port for the app and the next port for the error fixture.

In VS Code, select the starter configuration. When opening a parent folder, enable
`playwright.runGlobalSetupOnEachRun` in active workspace or user settings to pick up edits.

## Implementation order

1. Foundation and automated checks.
2. [PostgreSQL and Drizzle](03-database.md).
3. [GitHub sign-in](04-authentication.md) and sign-out. Keep the build private until registration
   controls are verified.
4. [Registration and invitations](04-authentication.md#registration).
5. [Administration](04-authentication.md#administrators) and account settings.
6. Verify production deployment, credentials and accessibility before release.
