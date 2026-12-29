# Security boundaries

## Secrets and access

Keep private [configuration](06-configuration.md) confined to the server. Never prefix secrets with
`NEXT_PUBLIC_`. Exclude database URLs, cookies, authorization headers, OAuth tokens, invitation
codes and secrets from logs, error messages, traces and build artifacts. Redact the
`Invitation-Code` request header at the proxy and in monitoring tools. Keep the
[operator command](04-authentication.md#invitation-codes) out of CI logs and terminal recordings.
Use synthetic credentials for automated checks. Review generated files before committing.

GitHub sends a temporary authorization code and state in the OAuth callback URL. The
[Next.js request filter](../next.config.ts) omits callback paths from the
[development request log](https://nextjs.org/docs/app/api-reference/config/next-config-js/logging).
Directory searches can contain names or emails. The development filter also omits `/admin`. Server
Function logging is disabled because
[`useActionState`](https://react.dev/reference/react/useActionState) passes the previous result,
including failed form drafts, into the next submission. Exclude these URLs and account and
moderation form data from production proxy logs and monitoring tools. Search terms can remain in
browser history. Use an administrator's own browser profile.

Check the verified session and permissions on the server at every protected read and write. Use the
session's identity to scope access. Treat client-supplied account IDs and OAuth callback data as
untrusted. See [Next.js authentication guidance](https://nextjs.org/docs/app/guides/authentication).

## Browser responses

The [Next.js configuration](../next.config.ts) applies the
[response headers](https://nextjs.org/docs/app/api-reference/config/next-config-js/headers) to every
path. Block framing and content sniffing, limit cross-origin referrer details and disable camera,
microphone and geolocation access. The content security policy blocks base URL changes and embedded
objects, and limits form submissions to the same origin. It does not restrict scripts. Keep the
framework signature and production browser source maps disabled. The
[HTTP regression](../tests/e2e/headers.http.ts) checks both successful and missing pages.

For public deployments, put a
[reverse proxy](https://nextjs.org/docs/app/guides/self-hosting#reverse-proxy) in front of the
loopback server. Terminate HTTPS there and limit request sizes and timeouts. Overwrite
`X-Forwarded-For` with the verified client address so callers cannot choose their rate limit key.
The in-memory limit applies per process. Exclude OAuth callback query strings from access logs.

## Database access

Use a dedicated application role for runtime reads and writes. Keep schema ownership and migration
credentials with a separate role. Neither routine role needs superuser access. Grant only the
[privileges](https://www.postgresql.org/docs/current/ddl-priv.html) required by the schema and
review them when adding tables or sequences.

Limit local access to loopback where possible. For a remote database, restrict incoming connections
to the application and migration hosts using network rules and
[PostgreSQL client authentication](https://www.postgresql.org/docs/current/auth-pg-hba-conf.html).
Require TLS with a trusted server certificate and hostname verification, equivalent to
[PostgreSQL verify-full](https://www.postgresql.org/docs/current/libpq-ssl.html). Apply the same
checks to migrations. Verify the pinned driver's behavior with an untrusted certificate and a
mismatched hostname. Both must fail. Never fall back to an unencrypted remote connection.

## Identity and administration

Follow the [authentication policy](04-authentication.md). Use HTTPS for deployed sign-in. Request
only the [GitHub permissions](https://better-auth.com/docs/authentication/github) needed to identify
the user. Sign-in uses the
[public profile](https://docs.github.com/en/rest/users/users#get-the-authenticated-user) and
requests only
[email access](https://docs.github.com/en/rest/users/emails#list-email-addresses-for-the-authenticated-user).
Keep provider credentials separate from application permissions.

Verify access through direct requests as well as the UI. Cover denied registration, invitation
reuse, sign-out, session revocation, removal of an administrator and disabled admin endpoints. Test
the routes that actually receive sign-in requests for rate limiting.

## Release checks

Follow the [verification plan](05-delivery.md#verification). Keep untrusted pull request jobs
isolated from deployment credentials. Review dependency advisories and changes to permissions,
authentication, configuration and migrations before release.
