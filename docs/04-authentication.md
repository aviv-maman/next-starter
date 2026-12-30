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

The current build supports GitHub sign-in, sign-out, an [account page](../src/app/account/page.tsx)
with [display name editing](#display-name) and [personal session controls](#personal-sessions),
[registration controls](#registration) and [administration](#administrators).

The [auth routes](../src/app/api/auth/[...all]/route.ts) accept only social sign-in, the GitHub
callback, session checks, renewal and sign-out. The [forms](../src/features/auth/auth-form.tsx) use
the Better Auth browser client and require JavaScript. On each request,
[the session helper](../src/features/auth/session.ts) checks the database session before returning
the user ID, name, email, administrator status, session ID, creation time and freshness to Server
Components.

Use [GitHub OAuth](https://better-auth.com/docs/authentication/github) as the only sign-in method.
This lets the starter ship without setting up email delivery. Each deployment needs GitHub OAuth
credentials and a callback URL. New sign-ins require access to GitHub. An existing valid local
session can continue during an outage if the application needs no other external services.

Include sign-in, session handling, sign-out, a protected page, basic account settings, error
handling, rate limiting and browser tests.

### Display name

Open **My account**, edit **Display name** and select **Save display name**. The name applies to
this application only. GitHub supplies the initial name. Later sign-ins preserve local edits because
[`overrideUserInfoOnSignIn`](https://better-auth.com/docs/reference/options) stays disabled.

The [Server Action](../src/app/account/actions.ts) checks the database session again. If the session
has expired or another account has signed in, it redirects home without saving. The action trims the
name and accepts a single line of 1 to 100 [Unicode code points](https://zod.dev/api#strings). The
server enforces this limit because
[HTML maxlength](https://developer.mozilla.org/en-US/docs/Web/HTML/Reference/Attributes/maxlength)
counts some characters twice. The action passes only the name to
[Better Auth's `updateUser`](https://better-auth.com/docs/concepts/users-accounts). Better Auth uses
the request's session to identify the user. The public `/api/auth/update-user` route stays closed,
and the action leaves the browser's session cookie alone.

The [form](../src/app/account/display-name-form.tsx) keeps the draft after validation or save errors
while the account is available. Saving works before JavaScript loads. If the server cannot verify
the session when rendering the page, it hides the profile and form. **Try again** loads the saved
profile without repeating the submission. You may need to re-enter the draft.

A successful save refreshes the account page. Other open tabs show the new name on their next page
load.

### Personal sessions

Under **My account**, **Current session** shows when you signed in. **Sign out** ends this session.
**Other active sessions** shows the sign-in time and current expiry in UTC for each other session.
Expiry can change on renewal. Confirm **Sign out this session** to end one, or **Sign out all other
sessions** to end every other active session at submission time. These
[forms](../src/app/account/session-forms.tsx) work before JavaScript loads.

Select **Save display name** before signing out other sessions or continuing to GitHub. While
JavaScript is loading or disabled, the browser can submit the form and reload the page. A full
reload or a trip to GitHub discards unsaved edits. Once React handles the form, signing out other
sessions keeps your draft. JavaScript is required to sign in again or sign out of the current
session.

The Server Action uses
[`Sec-Fetch-Mode`](https://developer.mozilla.org/en-US/docs/Web/HTTP/Reference/Headers/Sec-Fetch-Mode)
only to select the response format. A native form submission ends with a
[303 redirect](https://nextjs.org/docs/app/api-reference/functions/redirect), including on failure.
Reloading the resulting GET refreshes the list without submitting the old confirmation again. The
redirect carries a fixed feedback code. The server reads the active sessions again before displaying
the result. Display name drafts and session identifiers stay out of the URL.

Viewing and ending other sessions requires a sign-in less than 24 hours old. The page and the
[Server Action](../src/app/account/actions.ts) use Better Auth's
[`freshAge`](https://better-auth.com/docs/concepts/session-management#session-freshness). Renewal
leaves the original sign-in time unchanged. **Sign in again with GitHub** starts a new OAuth flow.
GitHub may reuse an existing login. Check the account and confirm the action again after returning.
You can still edit your display name or sign out of the current session without signing in again.

The server checks the request's session against the one that rendered the form. A new sign-in, even
by the same user, invalidates the old form. The browser receives session row IDs and timestamps for
these controls. Tokens, IP addresses and user agents stay out of the list. The public session
listing and revocation routes stay closed.

Better Auth 1.7.32 deletes other sessions individually. The
[database operation](../src/db/sessions.ts) uses one
[PostgreSQL DELETE](https://www.postgresql.org/docs/current/sql-delete.html) for both single and
bulk sign-out. It derives the owner from the still-active current session and excludes that session
from deletion. A revoked browser loses access on its next server check. An open page can remain
visible until a session check or navigation. Reload to see sessions opened elsewhere.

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
to keep database writes out of rendering. On the home, account and administration pages,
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
When upgrading Better Auth, run [`npm run test:auth`](../tests/auth/auth.test.ts) to verify both
transactions.

The [server](../src/lib/auth.ts) enforces the active mode when GitHub returns, even for direct
sign-in requests. Restart after changing the mode. Switching to `closed` blocks new registrations
already in progress. Existing users can still sign in.

### First account

1. Start with `REGISTRATION_MODE=invitation`.
2. [Issue an invitation](#invitation-codes) from a separate operator shell.
3. Enter the code on the home page and select **Sign in with GitHub**.
4. Optionally set `REGISTRATION_MODE=closed` to block further registrations.

The first account follows the same rules as every other account. It receives no automatic
administrator privileges. There is no separate setup wizard.

### Administrators

Only the operator assigns administrators. The default list is empty.

1. Register normally through GitHub.
2. Copy the internal **User ID** from **My account**. GitHub usernames, provider IDs and email
   addresses are separate identifiers.
3. Set the server-only `ADMIN_USER_IDS` to a comma-separated list of internal IDs and restart the
   application. Open **My account** and follow **Administration** to `/admin`.
4. To remove access, remove the ID and restart. The next request checks the new list, even from an
   existing session or a form opened before the restart. A stored `admin` role grants no access.

The [directory](../src/app/admin/page.tsx) lists 20 users per page. Search by name or email and
filter by active or banned status. The [user page](../src/app/admin/[userId]/page.tsx) shows
registration details and active sessions. Confirm each action. Administrators cannot moderate
themselves or each other. Revoke one session or all sessions to require a fresh sign-in. A ban also
blocks sign-in for 1, 7 or 30 days, or until explicitly lifted. Keep reasons short and free of
sensitive information. Only administrators see them. Unbanning never restores old sessions.

Each successful moderation change creates one
[audit event](03-database.md#administration-audit-log). If the event cannot be saved, PostgreSQL
rolls back the change. Denied, invalid, stale and unchanged submissions create no event. The log
covers administrator actions only. Automatic ban expiry and personal account changes are outside its
scope.

If a ban fails to save, the form keeps the reason and duration while you stay on the user page, even
if you revoke sessions. Check the details and confirm again before retrying. Ban edits and unbans
apply only to the revision shown when the form was opened. PostgreSQL
[checks that revision during the update](https://www.postgresql.org/docs/current/transaction-iso.html#XACT-READ-COMMITTED).
If another administrator has edited or replaced the ban, review the new details before acting.

Temporary bans follow Better Auth's application clock. At the exact expiry instant the ban is still
active. The directory, moderation commands and GitHub sign-in treat it as expired once the
application clock passes that instant. Keep the host clock synchronized.

Configure the [server permissions](../src/lib/permissions.ts) and rebuild to change the operations
available to all administrators. Disabling `listUsers` hides the directory and its link. Disabling
`getUser` blocks the detail page and all moderation. Disabling `listSessions` also prevents
single-session revocation. You can configure `ban`, `unban`, `revokeSession` and `revokeAll`
separately.

Two additional permissions are off by default. Both require `getUser` and leave sessions unchanged.

- Enable `updateDisplayName` to correct a user's [display name](#display-name). The same name rules
  apply as on **My account**. The change only succeeds if the saved name still matches the name
  shown when you opened the form. The user can change it again.
- Enable `editBan` together with `ban` and `unban` to change an active restriction without lifting
  it. Keep the current expiry to change only the reason, choose 1, 7 or 30 days, or select
  **Permanent**. A new duration starts when the server locks the user row. If the ban expires while
  the server waits for the lock, the edit fails and creates no audit event.

Administrators cannot create or delete users, change other profile fields, assign roles, impersonate
users or manage passwords.

The [Better Auth Admin plugin](https://better-auth.com/docs/plugins/admin) supplies the schema,
default role and sign-in hooks. Better Auth gives
[listed IDs](https://better-auth.com/docs/plugins/admin#admin-userids) every plugin permission. The
[auth configuration](../src/lib/auth.ts) registers no plugin endpoints and the HTTP allowlist stays
closed to admin requests. The [server reads](../src/features/admin/users.ts) and
[Server Action](../src/features/admin/actions.ts) verify the database session and permissions on
each request. The [queries](../src/db/admin.ts) select session IDs and timestamps only. A single
revocation matches both the public session ID and the selected user.

Better Auth 1.7.32 writes a ban and removes sessions separately. The starter does both in one
[transaction](https://www.postgresql.org/docs/current/tutorial-transactions.html). During GitHub
sign-in, session creation
[locks the user row](https://www.postgresql.org/docs/current/explicit-locking.html#LOCKING-ROWS) and
checks the ban again before replacing any session. Clearing an expired ban during sign-in also
checks the expiry at update time. These checks protect a new ban from an in-flight callback. The
database rejects revoked sessions on the next check. An already rendered page can remain visible
until a session check or navigation.

### Invitation codes

Use this flow to restrict new registrations without setting up email delivery or an admin UI. An
invitation is transferable. Anyone with the code and a GitHub account can use it once.

1. Set `DATABASE_URL` for the [invitation operator](06-configuration.md#invitation-operator) in a
   private shell. From the project root, run `npm run invite`.
2. Save the ID for revocation. Share only the code over a private channel. The command displays the
   code once and prints its UTC expiry, seven days after issuance. If you lose it, revoke it and
   issue another.
3. To revoke an unused invitation, run `npm run invite -- revoke <id>` with the saved ID. Keep the
   secret code out of command arguments and logs.

The [operator command](../scripts/invite.ts) generates 32 random bytes. PostgreSQL stores the
SHA-256 hash, ID and expiry. The form sends the code to the application's social sign-in endpoint in
the `Invitation-Code` header. The server looks up the hash and places only the matching ID in
[Better Auth's server context](https://better-auth.com/docs/concepts/oauth#passing-server-trusted-data).
GitHub receives the usual OAuth state value.

For a new user, a [before hook](../src/lib/auth.ts) calls
[redeemInvitation](../src/db/invitations.ts) in the registration transaction. PostgreSQL compares
the deadline with
[`clock_timestamp()`](https://www.postgresql.org/docs/current/functions-datetime.html#FUNCTIONS-DATETIME-CURRENT)
after any row lock wait. An expired invitation rolls back the deletion. A revoked or already used
code has no row to redeem. The deletion commits with the user and GitHub account. Canceling sign-in,
signing in to an existing account or failing to register leaves a valid code available. A session
failure after registration leaves the code consumed. Sign in again without a code.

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
