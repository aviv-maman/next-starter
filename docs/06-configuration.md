# Configuration

## Running the starter

The public starter works without an environment file. Keep `NEXT_TELEMETRY_DISABLED=1` in
`.env.local` to match the example, CI and browser builds. To set `APP_ORIGIN`, use the
[example](../.env.example) and put the value in an ignored `.env.local`. Omit it entirely to leave
it unset. An empty value fails validation.

[Startup validation](../src/env.ts) runs for `next dev` and `next start`. The build skips it. Use an
exact HTTPS origin such as `https://app.example.com` without credentials, trailing slash, path,
query or fragment. Only development allows HTTP on `localhost`, `127.0.0.1` or `[::1]`. This setting
validates the public origin. It does not change the server's listening address.

The [Next.js config](../next.config.ts) registers the next-intl plugin and generates English message
declarations on type generation, development and build. Run `npm run typecheck` to refresh the
generated types. [Package scripts](../package.json) bind development and production to loopback.
Choose a free port with `npm run dev -- --port 3261`.

- Keep `next-env.d.ts`, generated catalog declarations, compiler output and build caches ignored.
- Keep [IMAGE_HOSTS](../src/lib/image-hosts.ts) empty until a feature needs remote images. Next.js
  maps each listed hostname to an HTTPS pattern for image optimization.
- Visit `/`, `/en` and `/he` to compare [locale selection](01-architecture.md#running-application).
- Verify the [security policy](07-security.md) with the
  [isolated browser tests](05-delivery.md#verification).
- Do not reuse the reference's feature flags, provider callbacks or local secrets. Keep each project
  choice in its owning milestone and document its observable check.

## Target settings

This table is the future contract. The current app can boot with none of these values.

| Milestone | Inputs and defaults                                                                                                                                                   | Owner               |
| --------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------- |
| 9         | Require `APP_ORIGIN` for authentication. `DATABASE_URL` runtime and `MIGRATION_DATABASE_URL` DDL only.                                                                | Server and migrator |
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
