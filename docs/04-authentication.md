# Authentication

## Scope

The planned Better Auth packages, Drizzle adapter and auth CLI share the 1.7.32 baseline.

Use [Better Auth inside Next.js](https://better-auth.com/docs/integrations/next) with our own
unstyled, localized UI. Keep authentication data in our PostgreSQL database. The starter is
passwordless. Exclude password registration, password sign-in and password resets.

Use one application user identity across sign-in methods. The application owns registration policy,
authorization and user-facing feedback. Use Better Auth for credential verification, sessions and
provider integration. Keep provider-specific behavior out of application permissions.

## Version 1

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

Use Better Auth's [database sessions](https://better-auth.com/docs/concepts/session-management) in
PostgreSQL, its [cookie defaults](https://better-auth.com/docs/concepts/cookies) and its built-in
revocation methods.

| Setting     | Value          | Behavior                                                                       |
| ----------- | -------------- | ------------------------------------------------------------------------------ |
| `expiresIn` | 604800 seconds | Expire seven days after creation or renewal.                                   |
| `updateAge` | 86400 seconds  | Renew on eligible use after 24 hours.                                          |
| `freshAge`  | 86400 seconds  | Use the 24-hour window from session creation for actions that check freshness. |

Verify Better Auth's [rate limits](https://better-auth.com/docs/concepts/rate-limit) on the actual
authentication routes. Direct server calls through `auth.api` bypass these limits. Enforce
[authorization](01-architecture.md#application-boundary) on the server near data access.

## Registration

Require `REGISTRATION_MODE` at startup. Validate it with Zod against the three exact values below.
Stop startup if the variable is missing, empty or invalid. There is no runtime fallback. Use
`REGISTRATION_MODE=invitation` in `.env.example` as the recommended starting value.

| Mode         | New accounts                                                     | Existing accounts       |
| ------------ | ---------------------------------------------------------------- | ----------------------- |
| `open`       | A successful GitHub sign-in can create an account.               | Sign in normally.       |
| `invitation` | Require a valid invitation code and a successful GitHub sign-in. | Sign in without a code. |
| `closed`     | Block account creation even with a valid invitation.             | Sign in normally.       |

Enforce the active mode on the server before creating an account, including when a client calls the
sign-in endpoint directly. Apply the same policy to future registration methods. Better Auth
supports carrying server-validated information through the
[OAuth redirect](https://better-auth.com/docs/concepts/oauth) and blocking account creation in a
[database hook](https://better-auth.com/docs/concepts/database).

Test new and returning users in every mode. Include missing and invalid codes, direct requests and
registration that starts before the mode changes to `closed`.

### First account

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
unused.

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
