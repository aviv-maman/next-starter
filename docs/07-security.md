# Security boundaries

## Current public routes

The [header policy](../src/lib/security-headers.ts) sets framing, base, form, object, MIME, referrer
and browser capability restrictions. [Proxy](../src/proxy.ts) issues a new nonce per HTML request.
Forward the script policy to the renderer and return it to the browser. Development permits eval for
tooling. Production uses a nonce and strict-dynamic. A missing page and a missing file still need
protected HTML. The global 404 reuses the cookie-reading layout. Inspect raw HTML and nonce headers
on successive production requests.

The CSP reporting endpoint has bounded parsing and sanitized diagnostics. Keep reporting disabled
unless actively evaluating the additional directives. Unknown paths collapse to a generic category.
No full report bodies, query strings, identifiers or arbitrary paths in logs. Test only with
synthetic reports. Keep the server behind a trusted HTTPS proxy that overwrites forwarded headers.
See [the Next.js nonce guide](https://nextjs.org/docs/app/guides/content-security-policy).

The locale, device cookie and URL path are untrusted presentation inputs. Validate against explicit
choices, use ordinary React escaping, constrain rich-text tags and handle malformed cookies. A
translation failure should retain a usable label and expose only a locale and diagnostic code.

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
