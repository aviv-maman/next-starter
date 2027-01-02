# Security boundaries

## Current public surface

The public layout reads language and accessibility preferences without an application database.
[Proxy](../src/proxy.ts) forwards a per-request script nonce.
[Response headers](../src/lib/security-headers.ts) apply across the app. The
[report receiver](../src/app/api/csp-report/route.ts) returns 404 while report-only mode is
disabled. Test with synthetic reports. Keep the app on loopback until the forwarding headers and
HTTPS policy are verified behind Caddy.

### Production header contract

Apply per-request script nonces to rendered HTML including missing pages. Forward the policy to the
renderer so it can nonce the right scripts. Block framing, unsafe base URLs, object sources and
untrusted form targets. Suppress sensitive request logging and bound CSP reports to 16 KiB. Keep
reporting off until the handler and sanitized diagnostics are verified with synthetic reports. See
the [Next.js CSP guide](https://nextjs.org/docs/app/guides/content-security-policy).

## Planned private operations

Use [Next.js server-side authorization](https://nextjs.org/docs/app/guides/authentication) and
[OWASP session guidance](https://cheatsheetseries.owasp.org/cheatsheets/Session_Management_Cheat_Sheet.html).
Read [account rules](04-authentication.md) and [transactions](03-database.md#transaction-rules)
together. The table below defines minimum regression cases for deployment.

| Risk                       | Required control                                                                                               | Evidence                                                                                        |
| -------------------------- | -------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------- |
| Foreign task read or write | Query by session owner and task ID. Keep projected fields minimal.                                             | Another user receives the same result as a missing task for each mutation and read.             |
| Forged change              | Same-origin mutation checks, no state-changing confirmation on GET, request-size limits and server validation. | Cross-origin form is denied. Prefetched email links leave proofs unspent.                       |
| Provider confusion         | Exact registered callback, browser-bound state, PKCE, allowlisted issuer and local destinations.               | A mismatched flow or expired state terminates without a session.                                |
| Stale proof                | Bind purpose, address and ownership through the commit.                                                        | Run the [ownership test](09-roadmap.md#ownership-regression) with real transactions.            |
| Cross-account UI           | Clear private subtrees and drafts on session change and recheck on history restoration.                        | Stale forms fail on the server even with events suppressed.                                     |
| Disclosure                 | Separate activity, operator audits and service metrics.                                                        | Logs and browser payloads contain no credentials, task text or addresses outside authorized UI. |

## Limits and expiry

Use server-side counters shared by all replicas. Five mail starts per destination in 15 minutes, 20
per trusted client address in 15 minutes and a 60-second resend delay. Allow three guesses per
five-minute email proof, ten second-factor attempts per user per 15 minutes across challenges and 30
provider starts per client per 15 minutes. Use keyed opaque buckets and UTC windows. Count every
eligible attempt atomically. Fail closed when the counter service is unavailable. Keep delivery
responses indistinguishable for unknown accounts. Do not let a resend reset destination counters.

Use a provider-independent server session and limit pending proofs to their intended operation.
Separate digest keys, temporary mail encryption and authenticator encryption. Rotate by key version.
Keep an emergency procedure to revoke sessions and challenges. Never send an authenticator setup
secret to a third-party QR service. Provide a manual setup key too.

## Release checks

Follow [OAuth security guidance](https://www.rfc-editor.org/rfc/rfc9700) and
[the MFA guide](https://cheatsheetseries.owasp.org/cheatsheets/Multifactor_Authentication_Cheat_Sheet.html).
Review server entry points, link and recovery policy, ban enforcement, audit retention, deletion and
backup restoration independently before private deployment. Restrict experimental builds to local
synthetic data. Expired and revoked sessions must fail even when a browser kept the old screen.
