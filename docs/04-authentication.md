# Authentication

## Scope

Better Auth, its core package, the Drizzle adapter and the auth CLI use the same `^1.7.32` range.

Use [Better Auth inside Next.js](https://better-auth.com/docs/integrations/next) with our own
unstyled, localized UI. Keep authentication data in our PostgreSQL database. The starter is
passwordless. Exclude password registration, password sign-in and password resets.

Use one application user identity across sign-in methods. The application owns registration policy,
authorization and user-facing feedback. Use Better Auth for credential verification, sessions and
provider integration. Keep provider-specific behavior out of application permissions.

## Sign-in

Enable one or more [sign-in methods](06-configuration.md#environment-files). Choose
[GitHub](https://better-auth.com/docs/authentication/github),
[Google](https://better-auth.com/docs/authentication/google) or [email codes](#email-codes). Any
method can be the first or only one. All follow the same [registration rules](#registration). Only
email codes require SMTP. A valid local session can continue during a provider outage.

The [auth routes](../src/app/api/auth/[...all]/route.ts) allow session checks, renewal, sign-out and
the configured sign-in methods. Each enabled OAuth provider gets a callback. When another method is
available, users can connect an OAuth provider through `POST /api/auth/link-social`. The
[forms](../src/features/auth/auth-form.tsx) use the Better Auth browser client and require
JavaScript. On each request, [the session helper](../src/features/auth/session.ts) checks the
database session before returning the user ID, name, email, administrator status, session ID,
creation time and freshness to Server Components.

The [sign-in form](../src/features/auth/auth-form.tsx) supplies localized success and error URLs.
Better Auth keeps them in [OAuth state](https://better-auth.com/docs/concepts/oauth). Changing
languages in another tab leaves the original destination intact. If the callback cannot recover a
return URL, the home page uses
[normal language negotiation](01-architecture.md#language-and-navigation). Pages translate
recognized error codes and show a generic message for unknown failures.

### Email codes

Set `EMAIL_OTP_ENABLED=true` and configure [SMTP](06-configuration.md#optional-email-delivery).
Existing GitHub and Google users must [connect email](#connect-another-sign-in-method) first.
Enabling the feature leaves their sign-in methods unchanged.

1. Enter the invitation if required for a new account. Enter your email address and select **Send
   sign-in code**. Keep the page open.
2. Enter the six digits from the message and select **Sign in with code**. A new account starts with
   the display name **User** or **משתמש** in the language of the confirmation page. You can
   [edit it](#display-name) in **My account**.
3. If no message arrives, check the address and spam folder. Wait a minute before requesting another
   code. Use the latest code.
4. If the invitation expires or is revoked after delivery, enter a new invitation and request
   another email code. The form keeps your email address. The previous code has already been used.

Sign-in, reauthentication and connection codes use the language of the page requesting them,
including resends. For example, connecting email on a Hebrew page can send a Hebrew code followed by
an English [security alert](#security-notifications). Signing in again preserves your name.

[Better Auth Email OTP](https://better-auth.com/docs/plugins/email-otp) generates the code, stores
its hash in `verification` and consumes the code on success. Codes expire after five minutes and
allow three attempts. Requesting a replacement invalidates the previous code. The server skips
repeat sends while a code for the same address and purpose is less than a minute old, including when
requests arrive together. Better Auth also
[limits](https://better-auth.com/docs/concepts/rate-limit) each code endpoint to three requests per
IP per minute per process.

A sign-in code is bound to the address and the user ID that owned it at issuance. A code for an
unclaimed address can only register a new user and start that user's session. The server checks the
user ID again before issuing a session. A failed guess can restore the attempt counter only while
the address still has the same owner or remains unclaimed.

The public request returns the same acknowledgement for eligible and ineligible addresses.
[Next.js `after`](https://nextjs.org/docs/app/api-reference/functions/after) starts delivery after
the response. Delivery is best effort. A server restart, timeout or SMTP failure can interrupt it.
There is no automatic retry. Monitor delivery failures and verify the inbox during deployment.

The [HTTP route](../src/app/api/auth/[...all]/route.ts) allows code requests, email sign-in and
authenticated email connection when email sign-in is enabled. SMTP also enables the two
[address change endpoints](#email-address-changes). Each flow checks its own codes. The browser
receives a success flag and uses the session cookie for access.

### Email address changes

The server requires [recent authentication](#recent-authentication), a verified account address and
access to both inboxes. The account form is planned in the next PR. Losing the current inbox
requires a separate recovery flow.

1. Send `newEmail` to `POST /api/auth/email-otp/request-email-change` to receive a code at the
   current address. Include the account page's `expected-session-id` header on every step.
2. Repeat that request with the current inbox's `otp`. If the address is available, Better Auth
   sends a second code to the new inbox. The server returns the same acknowledgement when another
   account already owns the requested address.
3. Send `newEmail` and the second `otp` to `POST /api/auth/email-otp/change-email`. The server
   verifies the new address, saves it and invalidates outstanding sign-in and connection codes for
   both addresses. Linked provider IDs and the user's email sign-in preference survive the change.

The [handler](../src/lib/email-change.ts) uses
[Better Auth's two-inbox verification](https://better-auth.com/docs/plugins/email-otp#change-email-with-otp).
Both code messages use the page language. The current inbox shares a code slot with connecting email
sign-in. Requesting a replacement can cancel the other operation. Each change code is bound to the
initiating session, user and address pair. Restart from the current inbox if the session changes or
a code expires.

PostgreSQL locks the user and session and checks freshness again before each step. The final
transaction consumes the code and updates the verified address together. A failed guess still counts
toward the three-attempt limit. Codes expire after five minutes. Security activity records the
change without storing either address. The previous inbox receives a best-effort notification in the
account's saved language after commit.

### Recent authentication

Once 15 minutes have passed since sign-in, you need to sign in again to connect a sign-in method,
change your email address, view your security activity, view or end other sessions, or make an
administrative change. The server uses the original sign-in time and Better Auth's
[`freshAge`](https://better-auth.com/docs/concepts/session-management#session-freshness). Renewing a
session leaves that time unchanged. You can still edit your display name, sign out of the current
session and browse the administration directory if you have access.

When prompted, save any display name edits. Under **Connected sign-in methods**, sign in again with
the same account. Use an enabled method you already connected. Email requires a new code. An OAuth
provider may reuse an existing login, so a recent application sign-in alone cannot prove when the
provider last checked your credentials.

The [server](../src/lib/auth.ts) checks the original session and the application user ID. For OAuth,
Better Auth's
[server context](https://better-auth.com/docs/concepts/oauth#passing-server-trusted-data) carries
the session ID across the redirect. If you choose a different account, the check fails and your
original session stays in place. A successful sign-in replaces the current session. Return to the
operation, review the details and confirm again. The application never resubmits the original change
for you.

### Connect another sign-in method

1. Open **My account** and save any display name edits. [Sign in again](#recent-authentication) if
   prompted.
2. For **Connect Google** or **Connect GitHub**, choose a provider account with a verified email
   matching the address shown in **My account**. For **Connect email sign-in**, enter the code sent
   to that saved address and select **Confirm email sign-in**.
3. Check that the new method appears under **Connected sign-in methods**.

The server checks that the form's session is current and fresh before starting
[explicit linking](https://better-auth.com/docs/concepts/users-accounts#account-linking) and again
when the provider returns or you submit the email code. Connecting a provider keeps the current
session, profile and permissions. It works even when registration is closed. An identity already
connected to another user cannot be moved. There is no unlink or merge operation.

An email-first registration enables `user.emailOtpEnabled`. For existing users, the server sets this
field only after verifying the connection code and checking the session and address again. Better
Auth identifies email sign-ins by address, so the session transaction also checks this field. A
verified provider email alone grants no access through email codes.

If another tab has already connected email, confirming a new, valid code for the same address
succeeds without adding a second activity entry. The server still checks the session and address.
Each code works only once.

Automatic linking is disabled. Signing in with an unconnected OAuth identity whose email matches an
existing user returns `account_not_linked`. All enabled options remain visible with instructions to
use the existing method. The message keeps that method private. No new user or session is created
and no invitation is consumed. Signing in with a different email can create a separate user if
registration permits it. Connect providers through account settings instead.

After linking, Better Auth identifies the account by provider and stable provider ID (GitHub user ID
or [Google subject](https://developers.google.com/identity/openid-connect/openid-connect)). Changing
an email at the provider leaves the link and the application's email address intact.

### Security notifications

With [SMTP configured](06-configuration.md#optional-email-delivery), the starter emails the
account's previous verified address after an [email change](#email-address-changes). It also alerts
the saved, verified address when someone connects GitHub, Google or email sign-in. That message
names the new method, gives the time in UTC and explains what to do if the change was unexpected.
Registration, sign-in, failed attempts and repeat confirmations send no alert.

In **My account**, choose **Language for security emails** and save it to apply the choice across
devices. Choose **Default (English)** to remove the override. Switching the page language or opening
a shared link leaves this setting alone. Sign-in codes use a separate delivery path.

Delivery reads the [recipient's preference](03-database.md#account-preferences) after the response.
If the preference is missing or unavailable, the alert goes out in English. A failed lookup on the
account page shows an unavailable message in place of the editor. Other account controls still work.

If you receive an unexpected alert, contact the site administrator immediately. Open the site
directly and check [recent security activity](#personal-security-activity) in **My account**. Sign
out of all other sessions. This ends those sessions but leaves the new method connected.

The [auth hooks](../src/lib/auth.ts) schedule the [notification](../src/lib/email.ts) after a
successful connection. Delivery is independent of the activity log.
[Next.js `after`](https://nextjs.org/docs/app/api-reference/functions/after) runs the send after the
response. If scheduling or delivery fails, the connection stays active and the starter still
attempts to record the event. A restart can also interrupt delivery. The starter does not retry
automatically.

### Display name

Open **My account**, edit **Display name** and select **Save display name**. The name applies to
this application only. The first OAuth provider supplies the initial name for social registrations.
Later sign-ins preserve edits because
[`overrideUserInfoOnSignIn`](https://better-auth.com/docs/reference/options) stays disabled.

The [Server Action](../src/app/[locale]/account/actions.ts) checks the database session again. If
the session has expired or another account has signed in, it redirects home without saving. The
action trims the name and accepts a single line of 1 to 100
[Unicode code points](https://zod.dev/api#strings). The server enforces this limit because
[HTML maxlength](https://developer.mozilla.org/en-US/docs/Web/HTML/Reference/Attributes/maxlength)
counts some characters twice. The action passes only the name to
[Better Auth's `updateUser`](https://better-auth.com/docs/concepts/users-accounts). Better Auth uses
the request's session to identify the user. The public `/api/auth/update-user` route stays closed,
and the action leaves the browser's session cookie alone.

The [form](../src/app/[locale]/account/display-name-form.tsx) keeps the draft after validation or
save errors while the account is available. Saving works before JavaScript loads. If the server
cannot verify the session when rendering the page, it hides the profile and form. **Try again**
loads the saved profile without repeating the submission. You may need to re-enter the draft.

A successful save refreshes the account page. Other open tabs show the new name on their next page
load.

### Personal sessions

Under **My account**, **Current session** shows when you signed in. **Sign out** ends this session.
**Other active sessions** shows the sign-in time and current expiry in UTC for each other session.
Expiry can change on renewal. Confirm **Sign out this session** to end one, or **Sign out all other
sessions** to end every other active session at submission time. These
[forms](../src/app/[locale]/account/session-forms.tsx) work before JavaScript loads.

Select **Save display name** before signing out other sessions or continuing to a provider. While
JavaScript is loading or disabled, the browser can submit the form and reload the page. A full
reload or a trip to a provider discards unsaved edits. Once React handles the form, signing out
other sessions keeps your draft. JavaScript is required to sign in again or sign out of the current
session.

The Server Action uses
[`Sec-Fetch-Mode`](https://developer.mozilla.org/en-US/docs/Web/HTTP/Reference/Headers/Sec-Fetch-Mode)
only to select the response format. A native form submission ends with a
[303 redirect](https://nextjs.org/docs/app/api-reference/functions/redirect), including on failure.
Reloading the resulting GET refreshes the list without submitting the old confirmation again. The
redirect carries a fixed feedback code. The server reads the active sessions again before displaying
the result. Display name drafts and session identifiers stay out of the URL.

The page and the [Server Action](../src/app/[locale]/account/actions.ts) both require
[recent authentication](#recent-authentication) to view or end other sessions.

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

### Personal security activity

Open **My account** and select **Recent security activity**. [Sign in again](#recent-authentication)
if prompted. The [page](../src/app/[locale]/account/activity/page.tsx) shows up to 20 of your own
events, newest first, with times in UTC. It records successful sign-ins, new sign-in methods, email
address changes, sign-outs and sessions you ended elsewhere. Signing in again creates a new entry.
Ending all other sessions creates one entry.

Failed attempts, automatic session renewals and administrator actions stay out of this list. History
can have gaps if a write failed or [cleanup](03-database.md#event-retention) removed older events.
Check **Other active sessions** to see which sessions are still active.

### Access and recovery

Use another connected method or recover access through the provider. Losing all connected methods
can mean losing access to the application. Neither a recovery code nor an administrator can replace
a linked GitHub or Google identity. The starter has no separate recovery flow or account deletion.

### Sessions and abuse controls

The [Better Auth configuration](../src/lib/auth.ts) uses
[database sessions](https://better-auth.com/docs/concepts/session-management). PostgreSQL's
[`session` table](../src/db/schema/auth.ts) stores the session token, user ID, timestamps, IP
address and user agent. Protect this table and its backups. Better Auth encrypts the provider access
and refresh tokens in the `account` table. The starter discards ID tokens before storage. Schedule
[expired session cleanup](03-database.md#expired-sessions) as part of deployment.

The browser receives a signed, host-only session cookie. Better Auth's
[cookie defaults](https://better-auth.com/docs/reference/security) set `HttpOnly`, `SameSite=Lax`
and `Path=/`. HTTPS origins also get `Secure` and the `__Secure-` prefix.

These durations are starter policy. Keep them explicit across dependency updates.

| Setting     | Value          | Behavior                                                             |
| ----------- | -------------- | -------------------------------------------------------------------- |
| `expiresIn` | 604800 seconds | Expire seven days after creation or renewal.                         |
| `updateAge` | 86400 seconds  | Renew on eligible use after 24 hours.                                |
| `freshAge`  | 900 seconds    | Require a sign-in less than 15 minutes old for sensitive operations. |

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

Better Auth 1.7.32 can report sign-out success when the database rejects deletion. The
[sign-out hook](../src/lib/auth.ts) verifies the session with Better Auth and uses
[`DELETE … RETURNING`](https://www.postgresql.org/docs/19/sql-delete.html) to end it. When two tabs
sign out together, only the request that deletes the session records an event. If no row was
deleted, the hook checks that the session is gone before clearing the cookie. If revocation cannot
be confirmed, sign-out returns 503, records a fixed diagnostic without request data and lets the
user retry.

The [sign-in handler](../src/lib/auth.ts) uses
[request-scoped storage](https://nodejs.org/api/async_context.html) to pass the browser's headers to
the session adapter. After identity verification, the adapter removes the current session and
inserts its replacement in one
[transaction](https://www.postgresql.org/docs/current/tutorial-transactions.html). The transaction
commits before Better Auth issues the new cookie. If either write fails, PostgreSQL preserves the
previous session and the form reports a failure. Other browsers keep their own sessions. A late
renewal POST can require another sign-in but cannot restore the old account.

The [client](../src/lib/auth-client.ts) asks other tabs to recheck once when a document loads signed
in, including after an OAuth redirect. Better Auth also sends a notification on sign-out. WebKit
needs a first storage read to receive these events. No identity or token travels in the
notification.

The client waits for pending session checks to finish before acting on cached data. Signing in,
signing out or switching users sends stale tabs to `/en`, clearing any previous OAuth error.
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

| Mode         | New accounts                                             | Existing accounts     |
| ------------ | -------------------------------------------------------- | --------------------- |
| `open`       | Require a verified email address.                        | Sign in normally.     |
| `invitation` | Require a verified email address and a valid invitation. | No invitation needed. |
| `closed`     | Block account creation even with a valid invitation.     | Sign in normally.     |

Better Auth 1.7.32 commits the new user before starting the session transaction. Only OAuth
registrations add a provider account row. If session creation fails, the user is already registered.
They can sign in with the same method even if an operator closes registration before they retry.
When upgrading Better Auth, run [`npm run test:auth`](../tests/auth/auth.test.ts) to verify both
transactions.

The [server](../src/lib/auth.ts) enforces the active mode at registration, even for direct sign-in
requests. Restart after changing the mode. Switching to `closed` blocks new registrations already in
progress. Existing users can still sign in.

### First account

1. Start with `REGISTRATION_MODE=invitation`.
2. [Issue an invitation](#invitation-codes) from a separate operator shell.
3. Enter the code on the home page and select a sign-in method.
4. Optionally set `REGISTRATION_MODE=closed` to block further registrations.

The first account follows the same rules as every other account. It receives no automatic
administrator privileges. There is no separate setup wizard.

### Administrators

Only the operator assigns administrators. The default list is empty.

1. Register normally with any enabled sign-in method.
2. Copy the internal **User ID** from **My account**. Usernames, provider IDs and email addresses
   are separate identifiers.
3. Set the server-only `ADMIN_USER_IDS` to a comma-separated list of internal IDs and restart the
   application. Open **My account** and follow **Administration** to `/en/admin`.
4. To remove access, remove the ID and restart. The next request checks the new list, even from an
   existing session or a form opened before the restart. A stored `admin` role grants no access.

The [directory](../src/app/[locale]/admin/page.tsx) lists 20 users per page. Search by name or email
and filter by active or banned status. The [user page](../src/app/[locale]/admin/[userId]/page.tsx)
shows registration details. Viewing active sessions and submitting any moderation action require
[recent authentication](#recent-authentication). After signing in again, reopen the user page. An
earlier session's confirmation no longer applies. Administrators cannot moderate themselves or each
other. Revoke one session or all sessions to require a fresh sign-in. A ban also blocks sign-in for
1, 7 or 30 days, or until explicitly lifted. Keep reasons short and free of sensitive information.
Only administrators see them. Unbanning never restores old sessions.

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
active. The directory, moderation commands and sign-in treat it as expired once the application
clock passes that instant. Keep the host clock synchronized.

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
[auth configuration](../src/lib/auth.ts) registers no admin endpoints and the HTTP allowlist stays
closed to admin requests. The [server reads](../src/features/admin/users.ts) and
[Server Action](../src/features/admin/actions.ts) verify the database session and permissions on
each request. The [queries](../src/db/admin.ts) select session IDs and timestamps only. A single
revocation matches both the public session ID and the selected user.

Better Auth 1.7.32 writes a ban and removes sessions separately. The starter does both in one
[transaction](https://www.postgresql.org/docs/current/tutorial-transactions.html). During sign-in,
session creation
[locks the user row](https://www.postgresql.org/docs/current/explicit-locking.html#LOCKING-ROWS) and
checks the ban again before replacing any session. Clearing an expired ban during sign-in also
checks the expiry at update time. These checks protect a new ban from an in-flight callback. The
database rejects revoked sessions on the next check. An already rendered page can remain visible
until a session check or navigation.

### Invitation codes

Use this flow to restrict new registrations. Invitations are transferable and can be used once with
any enabled sign-in method.

1. Set `DATABASE_URL` for the [invitation operator](06-configuration.md#invitation-operator) in a
   private shell. From the project root, run `npm run invite`.
2. Save the ID for revocation. Share only the code over a private channel. The command displays the
   code once and prints its UTC expiry, seven days after issuance. If you lose it, revoke it and
   issue another.
3. To revoke an unused invitation, run `npm run invite -- revoke <id>` with the saved ID. Keep the
   secret code out of command arguments and logs.

The [operator command](../scripts/invite.ts) generates 32 random bytes. PostgreSQL stores the
SHA-256 hash, ID and expiry. The form sends the invitation in the `Invitation-Code` header. For
OAuth, the server looks up the hash and places only the matching ID in
[Better Auth's server context](https://better-auth.com/docs/concepts/oauth#passing-server-trusted-data).
The provider receives the usual OAuth state value. For email, the form sends the invitation when
requesting a code and again when signing in. The server checks it at both steps for a new user.

For a new user, the [auth integration](../src/lib/auth.ts) calls
[redeemInvitation](../src/db/invitations.ts) in the registration transaction. PostgreSQL compares
the deadline with
[`clock_timestamp()`](https://www.postgresql.org/docs/current/functions-datetime.html#FUNCTIONS-DATETIME-CURRENT)
after any row lock wait. An expired invitation rolls back the deletion. A revoked or already used
code has no row to redeem. The deletion commits with the user and any provider account. Canceling
sign-in, signing in to an existing account or failing to register leaves a valid code available. A
session failure after registration leaves the invitation consumed. Sign in again without it.

## Later sign-in methods

When adding [passkeys](https://better-auth.com/docs/plugins/passkey), require explicit
[account linking](https://better-auth.com/docs/concepts/users-accounts) so users retain the same
application identity and data. Disable automatic linking based on matching email addresses.

## Integration guidance

- Start with Better Auth's own provider and plugin configuration. Avoid a custom provider framework.
  Each application should be able to enable the methods it needs.
- Use the [core schema](https://better-auth.com/docs/concepts/database) for users, sessions,
  accounts and verifications. Review additional tables when enabling plugins.
- Test each enabled callback, canceled sign-in and sign-out through the Next.js routes. Verify
  protected access on the server and confirm that returning users reach their existing account.
