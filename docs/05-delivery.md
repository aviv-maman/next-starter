# Testing and delivery

## Development commands

Run `bun run dev` to develop and `bun run check` before review. Use `bun run test` for fast Node
tests and `bun run test:e2e` for Playwright. Filter by path, for example
`bun run test:e2e tests/errors`.

## Git hooks

Run `bun run hooks:install` once per clone. If it detects a conflict, inspect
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

[CI](../.github/workflows/ci.yml) runs lint, type checks, unit tests, production startup, HTTP,
Chromium, WebKit and separate database and authentication tests. Local `bun run check` also covers
Firefox and emulated mobile Chrome.

Run `bun run test:db` as a non-root user with
[PostgreSQL 19](06-configuration.md#prepare-postgresql) and `openssl` on `PATH`. Both `test:db` and
`test:auth` check the major version of `postgres`, `initdb`, `pg_ctl` and `psql` before starting a
cluster. The [database test](../tests/database.test.ts) creates a temporary loopback cluster and its
own credentials. It applies migrations twice, checks provider identity ownership and exercises the
runtime role and pool. It counts driver calls after setup to verify that a successful session lookup
and a provider account lookup each load their user in one `SELECT`. Both the application and
migration commands must reject untrusted and mismatched certificates. These checks cover the test
grants. The suite also verifies the audit table's column permissions and the retention cutoff.
Verify each deployment's grants separately.

Run `bun run test:auth` with the same tools and Playwright Chromium and WebKit. The
[authentication test](../tests/auth.test.ts) uses a fresh cluster and an isolated production build.
It simulates GitHub authorization in the browser and intercepts the server's GitHub requests. It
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
expired session must also prevent a save. Run the suite separately from editor tests on port 3101.

The [personal session suite](../tests/sessions.test.ts) checks individual and bulk sign-out,
keyboard focus, profile drafts and browser response privacy in Chromium, WebKit and locally in
Firefox. Each browser also delays application scripts with JavaScript enabled and checks that the
save-first warning appears before a native sign-out. With JavaScript disabled, each browser saves a
name and submits a bulk sign-out. After both success and denied deletion, a new session must survive
reloading the result. Each browser also checks the exact 24-hour limit and saving a name before
returning to GitHub. Chromium checks retries after denied session reads and deletes and native
submissions across account changes. The database suite verifies that a single delete preserves the
current session, expired rows and other users' sessions, even when a sign-in replaces the request's
session between authorization and deletion.

The same command runs [invitation tests](../tests/invitations.test.ts) separately on that port. They
check issuance and revocation with the operator role, registration mode changes during GitHub
authorization, expiry, cancellation, concurrent claims, rollback and retry after a session failure.
The expiry test holds an invitation row until the database deadline passes while the isolated
application clock lags behind.

The [administration suite](../tests/admin.test.ts) runs on the same port with its own disposable
database and synthetic users. Chromium checks operator assignment, stale forms after a restart,
closed plugin routes, pagination, clearing filters, session privacy, revocation, bans and recovery.
Two tabs verify that a stale unban leaves a newer ban in place. A frozen application clock checks
the exact expiry instant and the following millisecond. Two checks hold the user row while GitHub
sign-in tries to issue a session or clear an expired ban. The suite verifies the administrator,
target, action and session count in the audit log. Denying session deletion or audit insertion
during a ban rolls back the change and intentionally produces a fixed diagnostic. The suite checks
the saved reason and expiry after revoking sessions between a failed ban and its retry, with both
edited and untouched drafts.

CI selects `/usr/lib/postgresql/19/bin` on Ubuntu 26.04. If the server or client is missing, CI
installs the versioned packages from the
[PostgreSQL APT repository](https://www.postgresql.org/download/linux/ubuntu/). The workflow prints
the server version and uses the same disposable clusters as local tests.

[Playwright](../playwright.config.ts) builds isolated copies of the app and error fixture. Import
`test` from the [error fixture](../tests/errors/fixture.ts) in error specs. Both apps start even for
a filtered run. The Bun launcher uses ports 3099 and 3100. Direct Playwright and VS Code use 3101
and 3102. Set `E2E_WEB_PORT` to override the first port.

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
