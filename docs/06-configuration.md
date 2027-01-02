# Configuration

## Running the starter

Start with [package.json](../package.json), [.node-version](../.node-version),
[Next configuration](../next.config.ts) and [TypeScript settings](../tsconfig.json). No required
application environment variables. Stop old services when switching to the foundation. Local ignored
environment files can still be read by Next.js. Retire old provider, SMTP and database credentials
separately with their owner. Keep real values outside tracked files.

- Development and start bind to IPv4 loopback. Use `npm run dev -- --port 3217` to change the port.
  Use the same external URL throughout a browser test. Development headers differ from production.
- For tests the launcher sets its own base port. A second consecutive port serves failure cases.
  Keep the pair in 1–65535. See [browser settings](../tests/env.ts) for shell variables passed
  through. CI runs with telemetry disabled. Browser fixtures contain synthetic data only.
- next-intl generates declarations for both English files. Keep catalogs flat within a namespace.
  Edit the English and Hebrew source files together. Restart the dev server after adding namespaces.
  The generated files are ignored. Keep shared messages independent of feature catalogs.
- Retain typed routes, the Rust React Compiler and the global 404 flag. Avoid speculative remote
  image hosts, server externals, custom webpack rules and per-provider request exclusions. The only
  current localized route name is `/`, mapped to both language prefixes.
- The [report-only switch](../src/lib/security-headers.ts) is off. Treat a change to CSP, locale
  negotiation or typed routes as a browser and HTTP regression risk.
- Keep imports server-only where appropriate. Explicitly validate individual runtime inputs as their
  consumers arrive. Fail startup on inconsistent enabled features. Never output setting values.

See the [browser launcher](../scripts/check-browser.ts) for the default base port.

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
