# Authentication

## Scope

Better Auth, its Drizzle adapter and the auth CLI use the same `^1.7.32` range.

Use [Better Auth inside Next.js](https://better-auth.com/docs/integrations/next) with our own
unstyled, localized UI. Keep authentication data in our PostgreSQL database. The starter is
passwordless. Exclude password registration, password sign-in and password resets.

Use one application user identity across sign-in methods. The application owns registration policy,
authorization and user-facing feedback. Use Better Auth for credential verification, sessions and
provider integration. Keep provider-specific behavior out of application permissions.

## Version 1

The current build supports GitHub sign-in, sign-out and a read-only
[account page](../src/app/account/page.tsx). Invitations and administration below describe planned
work. Until codes are implemented, only `open` permits registration. Keep the build private.

The [auth routes](../src/app/api/auth/[...all]/route.ts) accept only social sign-in, the GitHub
callback, session checks, renewal and sign-out. The [forms](../src/features/auth/auth-form.tsx) use
the Better Auth browser client and require JavaScript. On each request,
[`getSession()`](../src/features/auth/session.ts) checks the database session before returning the
user ID, name, email and session creation time used by the pages.

Use [GitHub OAuth](https://better-auth.com/docs/authentication/github) as the only sign-in method.
This lets the starter ship without setting up email delivery. Each deployment needs GitHub OAuth
credentials and a callback URL. New sign-ins require access to GitHub. An existing valid local
session can continue during an outage if the application needs no other external services.

Include sign-in, session handling, sign-out, a protected page, basic account settings, error
handling, rate limiting and browser tests.

### Access and recovery

Use
[GitHub account recovery](https://docs.github.com/en/authentication/securing-your-account-with-two-factor-authentication-2fa/recovering-your-account-if-you-lose-your-2fa-credentials).
If GitHub access is permanently lost, a user may lose access to the application. Version 1 provides
no alternative recovery flow, email changes or account deletion.

### Sessions and abuse controls

The [Better Auth configuration](../src/lib/auth.ts) uses
[database sessions](https://better-auth.com/docs/concepts/session-management). PostgreSQL's
[`session` table](../src/db/schema/auth.ts) stores the session token, user ID, timestamps, IP
address and user agent. Protect this table and its backups. OAuth token encryption applies to
provider tokens in the `account` table. Schedule
[expired session cleanup](03-database.md#expired-sessions) as part of deployment.

The browser receives a signed, host-only session cookie. Better Auth's
[cookie defaults](https://better-auth.com/docs/reference/security) set `HttpOnly`, `SameSite=Lax`
and `Path=/`. HTTPS origins also get `Secure` and the `__Secure-` prefix.

These durations are starter policy. Keep them explicit across dependency updates.

| Setting     | Value          | Behavior                                                                       |
| ----------- | -------------- | ------------------------------------------------------------------------------ |
| `expiresIn` | 604800 seconds | Expire seven days after creation or renewal.                                   |
| `updateAge` | 86400 seconds  | Renew on eligible use after 24 hours.                                          |
| `freshAge`  | 86400 seconds  | Use the 24-hour window from session creation for actions that check freshness. |

[Server Components cannot set cookies](https://better-auth.com/docs/integrations/next). Use
[`deferSessionRefresh`](https://better-auth.com/docs/concepts/session-management#defer-session-refresh)
to keep database writes out of rendering. On the home and account pages,
[`SessionStatus`](../src/features/auth/session-status.tsx) uses Better Auth's `useSession()` to
check the session in the browser. This adds a GET on initial load, including for signed-out
visitors. Better Auth sends a POST only when renewal is due. An
[after hook](https://better-auth.com/docs/concepts/hooks) limits both responses to the user ID,
session creation and expiration times and renewal flag, or `null` for a missing session. Keep the
session token in the HTTP-only cookie.

The [route handler](../src/app/api/auth/[...all]/route.ts) strips `Set-Cookie` from session GETs.
Better Auth can clear a cookie for an expired or revoked session. A delayed response could then
clear a newer login. With this database-backed configuration, an invalid cookie can remain in the
browser until expiry, sign-out or the next login. It grants no access. If the renewal POST commits
but its response is lost, the browser can keep the old expiry and require sign-in again.

### Sign-out and account changes

Better Auth 1.7.32 can report sign-out success when the database rejects deletion. The sign-out hook
reads the current session on the server and checks the result of
[`revokeSession`](https://better-auth.com/docs/concepts/session-management) before clearing the
cookie. A missing or expired session already has no access. If revocation cannot be confirmed,
sign-out returns 503, records a fixed diagnostic without request data and lets the user retry.

The [OAuth callback](../src/lib/auth.ts) uses
[request-scoped storage](https://nodejs.org/api/async_context.html) to pass the browser's headers to
the session adapter. After GitHub verification, the adapter removes the current session and inserts
its replacement in one
[transaction](https://www.postgresql.org/docs/current/tutorial-transactions.html). The transaction
commits before Better Auth issues the new cookie. If either write fails, PostgreSQL preserves the
previous session and the callback redirects home with localized feedback. Other browsers keep their
own sessions. A late renewal POST can require another sign-in but cannot restore the old account.

The [client](../src/lib/auth-client.ts) asks other tabs to recheck once when a document loads signed
in, including after a GitHub redirect. Better Auth also sends a notification on sign-out. WebKit
needs a first storage read to receive these events. No identity or token travels in the
notification.

The client waits for pending session checks to finish before acting on cached data. Signing in,
signing out or switching users sends stale tabs to `/`, clearing any previous OAuth error.
[SessionStatus](../src/features/auth/session-status.tsx) navigates after rendering so stale browser
data cannot repeatedly interrupt the signed-out home page.

When the same user signs in again, the account page compares the displayed sign-in time with the one
the browser observed. Either can change first. The page checks again whenever either timestamp
changes and
[refreshes the server-rendered details](https://nextjs.org/docs/app/api-reference/functions/use-router#routerrefresh)
if they differ. A new sign-in also clears a failed switch message on the home page. A normal renewal
preserves the original sign-in time.

A failed check on a signed-in page shows a localized retry message. With storage blocked or a tab
suspended, the previous page can remain visible until a focus check or navigation. The server
authorizes each protected request.

Verify Better Auth's [rate limits](https://better-auth.com/docs/concepts/rate-limit) on the actual
authentication routes. Direct server calls through `auth.api` bypass these limits. Enforce
[authorization](01-architecture.md#application-boundary) on the server near data access.

## Registration

Require `REGISTRATION_MODE` at startup. Validate it with Zod against the three exact values below.
Stop startup if the variable is missing, empty or invalid. There is no runtime fallback. Use
`REGISTRATION_MODE=invitation` in `.env.example` as the recommended starting value.

| Mode         | New accounts                                                  | Existing accounts       |
| ------------ | ------------------------------------------------------------- | ----------------------- |
| `open`       | Allow registration after GitHub verifies the user's identity. | Sign in normally.       |
| `invitation` | Require GitHub verification and a valid invitation code.      | Sign in without a code. |
| `closed`     | Block account creation even with a valid invitation.          | Sign in normally.       |

Better Auth 1.7.32 commits the new user and their link to GitHub before starting the session
transaction. If session creation fails, the user is already registered. They can sign in with the
same GitHub account even if an operator changes `REGISTRATION_MODE` to `closed` before they retry.
When upgrading Better Auth, run [`bun run test:auth`](../tests/auth.test.ts) to verify both
transactions.

Enforce the active mode on the server before creating an account, including when a client calls the
sign-in endpoint directly. Apply the same policy to future registration methods. Better Auth
supports carrying server-validated information through the
[OAuth redirect](https://better-auth.com/docs/concepts/oauth) and blocking account creation in a
[database hook](https://better-auth.com/docs/concepts/database).

Test new and returning users in every mode. Include missing and invalid codes, direct requests and
registration that starts before the mode changes to `closed`.

### First account

Once invitations are implemented, use the following procedure.

1. Start with `REGISTRATION_MODE=invitation`. If a fresh installation starts in `closed` mode,
   switch it to `invitation` before registering.
2. Run `bun run invite` to generate an invitation code.
3. Use the code to register through GitHub.
4. Optionally set `REGISTRATION_MODE=closed` to block further registrations.

The first account follows the same rules as every other account. It receives no automatic
administrator privileges. There is no separate setup wizard.

### Administrators

Enable the [Better Auth Admin plugin](https://better-auth.com/docs/plugins/admin) in version 1 and
include its schema changes in the Drizzle migrations. Leave dashboard design to each application. A
deployment can have zero, one or several administrators.

1. Register normally through GitHub.
2. Copy your internal Better Auth user ID from account settings. GitHub usernames, provider IDs and
   email addresses are separate identifiers.
3. Set the server-only `ADMIN_USER_IDS` to a comma-separated list of internal IDs and restart the
   application. Parse the list with Zod in `src/env.ts` and pass it to `adminUserIds`. An
   unconfigured list grants no administrator access through this setting.

Keep administrator assignment under operator control. Better Auth also recognizes the stored `admin`
role. Verify that removing an ID and restarting revokes access even for an existing session. Check
the plugin's [HTTP routes](https://better-auth.com/docs/reference/options#disabledpaths) directly so
they cannot bypass registration, passwordless sign-in or account restrictions. Disable unused admin
endpoints, including account creation, role changes, password assignment, impersonation and account
removal. Keep account settings limited to the signed-in user's data.

### Invitation codes

Server operators use `bun run invite` to generate an individual code and share it manually. Each
code is single-use, expires seven days after issuance and can be revoked from the CLI. Store only
its hash in PostgreSQL. Keep codes out of logs. Invitations are transferable because they are not
tied to an email address. Version 1 has no invitation administration UI.

Recheck the invitation before creating the account. Reject a code that expired, was revoked or was
already used during the GitHub redirect. Consume it only when account creation commits. Canceling
GitHub sign-in, signing in to an existing account or failing to create an account leaves the code
unused. If session creation fails after registration commits, the code stays consumed.

Verify that concurrent attempts with the same code create at most one account and that a failed
registration rolls back consumption. The
[Drizzle adapter](https://better-auth.com/docs/adapters/drizzle) disables transactions by default.
Verify that both writes share the same
[database transaction](https://www.postgresql.org/docs/current/tutorial-transactions.html).

## Later sign-in methods

Add [email OTP](https://better-auth.com/docs/plugins/email-otp),
[Google OAuth](https://better-auth.com/docs/authentication/google) and
[passkeys](https://better-auth.com/docs/plugins/passkey) in future versions. Require explicit
[account linking](https://better-auth.com/docs/concepts/users-accounts) so users retain the same
application identity and data. Disable automatic linking based on matching email addresses.

## Integration guidance

- Start with Better Auth's own provider and plugin configuration. Avoid a custom provider framework.
  Each application should be able to enable the methods it needs.
- Use the [core schema](https://better-auth.com/docs/concepts/database) for users, sessions,
  accounts and verifications. Review additional tables when enabling plugins.
- Test the GitHub callback, canceled sign-in and sign-out through the Next.js routes. Verify
  protected access on the server and confirm that returning users reach their existing account.
