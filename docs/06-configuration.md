# Configuration

## Running the starter

The scaffold needs no application environment variables. The CLI can still load ignored `.env*`
files if present. Keep them private. Review obsolete credentials separately with their owner.
The [generated config](../next.config.ts) has no application options. [Package scripts](../package.json)
bind development and production to loopback. Choose a free port using `npm run dev -- --port 3261`.
The generated TypeScript and [package lock](../package-lock.json) are the starting point.

- Keep `next-env.d.ts`, compiler output, build caches, local reports and local skills ignored.
- Only `/` exists. No CSP receiver or route rewrite runs today. The [security contract](07-security.md)
  describes the policy to introduce before delivery.
- Add catalog declarations and next-intl routing at milestone 2. Recreate the browser launcher's
  isolated environments and ports together with browser fixtures at milestone 7.
- Do not reuse the reference's feature flags, provider callbacks or local secrets. Keep each
  project choice in its owning milestone and document its observable check.

## Target settings

This table is the future contract. The current app can boot with none of these values.

| Milestone | Inputs and defaults                                                                                                                                                   | Owner               |
| --------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------- |
| 9         | `APP_ORIGIN` exact HTTPS origin, localhost loopback allowed in development. `DATABASE_URL` runtime and `MIGRATION_DATABASE_URL` DDL only.                             | Server and migrator |
| 9         | `REGISTRATION_MODE` defaults to invitation. Allowed open, invitation, closed. `GITHUB_CLIENT_ID` and `GITHUB_CLIENT_SECRET` together.                                 | App                 |
| 9         | `PROOF_KEY`, `DATA_KEY`, `KEY_VERSION` supplied by the secret manager. Use separate keys for digests and encryption.                                                  | Server and worker   |
| 9         | `MAIL_FROM`, `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASSWORD`. Loopback test sink uses port 1025 with synthetic recipients. Remote transport uses verified TLS. | Worker              |
| 12        | `GOOGLE_CLIENT_ID` plus `GOOGLE_CLIENT_SECRET` as a pair. `EMAIL_OTP_ENABLED` defaults to false.                                                                      | App                 |
| 13        | `TOTP_KEY` and versioned key ring for enrolled secrets.                                                                                                               | Server only         |
| 15        | Set the first operator through the audited CLI. Admin capabilities are versioned server policy.                                                                       | Operator            |

Register `/api/auth/callback/github` and `/api/auth/callback/google` under the exact app origin.
Require one enabled primary method and working delivery for inbox proof and security alerts. SMTP
settings alone never enable email login. Start workers with a separate least-privilege role. No
secrets in client props or NEXT_PUBLIC variables. Keep provider settings and callback state on the
server. See [the complete flows](04-authentication.md).
