# Security boundaries

## Secrets and access

Keep private [configuration](06-configuration.md) confined to the server. Never prefix secrets with
`NEXT_PUBLIC_`. Exclude database URLs, cookies, authorization headers, OAuth tokens, invitation
codes, email codes and SMTP credentials from logs, error messages, traces and build artifacts.
Redact the `Invitation-Code` request header at the proxy and in monitoring tools. Keep the
[operator command](04-authentication.md#invitation-codes) out of CI logs and terminal recordings.
Use synthetic credentials for automated checks. Review generated files before committing.

OAuth providers send a temporary authorization code and state in the callback URL. The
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
objects, and limits form submissions to the same origin. Keep the framework signature and production
browser source maps disabled. The [HTTP regression](../tests/e2e/headers.http.ts) checks both
successful and missing pages.

For public deployments, put a
[reverse proxy](https://nextjs.org/docs/app/guides/self-hosting#reverse-proxy) in front of the
loopback server. Redirect HTTP to HTTPS at the proxy, terminate TLS there and limit request sizes
and timeouts. Overwrite `X-Forwarded-For` with the verified client address so callers cannot choose
their rate limit key. The in-memory limit applies per process. Exclude OAuth callback query strings
from access logs.

### Script restrictions

[Next.js Proxy](../src/proxy.ts) adds a fresh random value (a nonce) to the
[base policy](../src/lib/security-headers.ts) for each page request. Next.js reads the policy from
the request and marks its scripts with the nonce. The browser receives the same policy in the
response.
[`strict-dynamic`](https://developer.mozilla.org/en-US/docs/Web/HTTP/Guides/CSP#the_strict-dynamic_keyword)
allows trusted scripts to load more scripts. Scripts in the initial HTML need the matching nonce.
Only development permits `unsafe-eval` for React debugging.

[Nonces require dynamic rendering](https://nextjs.org/docs/app/guides/content-security-policy#how-nonces-work-in-nextjs).
Session reads already make the home, account and admin pages dynamic. The
[404 page](../src/app/not-found.tsx) waits for the request with
[`connection()`](https://nextjs.org/docs/app/api-reference/functions/connection). Do the same for
new pages that would otherwise render at build time. Avoid caching HTML across requests at a reverse
proxy or CDN. The [browser tests](../tests/e2e/csp.spec.ts) check nonce freshness, the rendered
scripts and enforcement.

### HTTP Strict Transport Security

Have the proxy overwrite
[`X-Forwarded-Proto`](https://developer.mozilla.org/en-US/docs/Web/HTTP/Reference/Headers/X-Forwarded-Proto)
with the protocol the browser used. In production, [Next.js](../next.config.ts) sends
[`Strict-Transport-Security`](https://developer.mozilla.org/en-US/docs/Web/HTTP/Reference/Headers/Strict-Transport-Security)
when that value is `https`. Pass the response header through unchanged. Check that public HTTPS
responses, including 404s, carry exactly one copy and HTTP redirects carry none.

The policy lasts two years (`max-age=63072000`) and covers only the current host. This matches
[Vercel's custom domain default](https://vercel.com/docs/cdn-security/encryption#support-for-hsts).
Keep `includeSubDomains` and `preload` off. Browsers remember the policy even if you move the
hostname to another server, so keep a valid certificate in place during a move.

For a new self-hosted site, verify HTTPS and certificate renewal before committing to two years. For
a [gradual rollout](https://hstspreload.org/), start with a shorter duration before the first
deployment. Update the [HTTP test](../tests/e2e/headers.http.ts) and rebuild with each change.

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
Google uses `openid`, `email` and `profile` for sign-in. The server accepts the authorization code
flow and rejects client-supplied scopes, extra OAuth parameters and direct Google ID token sign-in.
Keep provider credentials separate from application permissions. Follow the
[account linking policy](04-authentication.md#connect-another-sign-in-method) when adding providers.

Verify access through direct requests as well as the UI. Cover denied registration, invitation
reuse, sign-out, session revocation, removal of an administrator and disabled admin endpoints. Test
the routes that actually receive sign-in requests for rate limiting.

## Release checks

Follow the [verification plan](05-delivery.md#verification). Keep untrusted pull request jobs
isolated from deployment credentials. Review dependency advisories and changes to permissions,
authentication, configuration and migrations before release.
