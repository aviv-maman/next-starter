# Roadmap

Use this roadmap to decide what to build next. The [starter guide](README.md) describes what works
today.

1. **Finish the unstyled Better Auth starter.** Follow the accessibility menu with
   [English and Hebrew](#english-and-hebrew), then complete [account security](#account-security).
   This version defines the behavior all variants must preserve.
2. **Build the [custom authentication variant](#custom-authentication)** after localization and
   account security are complete. Keep the Better Auth version available.
3. **Decide on [Astryx](#astryx)** only after the two unstyled variants have equivalent behavior.

Keep every variant passwordless. Permanently exclude passwords, password resets and administrator
password management. [Passkeys](#later) remain deferred in every variant.

At each dependency upgrade,
[revisit experimental features](02-technology-stack.md#review-experimental-features-on-upgrades) and
migrate adopted features to stable APIs as they become available.

## Accessibility

Keep the [accessibility menu](01-architecture.md#accessibility-preferences) available before sign-in
in every variant. Target [WCAG 2.2 Level AA](https://www.w3.org/TR/WCAG22/) with and without
preferences. Apply the [automated and manual checks](05-delivery.md#accessibility) to new flows.
Verify that each sign-in and recovery method works with the keyboard and assistive technology.

When styling any variant, check these behaviors as the device settings change with the page open.

- When adding a theme, offer Light, Dark and System. Follow `prefers-color-scheme` in System mode
  and preserve the selected theme when accessibility preferences reset.
- When adding translucent backgrounds, keep them opaque by default. Enable translucency only for
  `prefers-reduced-transparency: no-preference` so unsupported browsers keep the opaque fallback.

## English and Hebrew

Add right-to-left Hebrew (`he`) to the existing left-to-right English (`en`)
[routing](01-architecture.md#language-and-navigation) before the next account security feature. Keep
both languages working in every variant as account features are added.

- Use `/en/account` and `/he/account`. Keep route names shared and the language cookie disabled.
  Respect the URL on shared links. For unprefixed pages, match the browser's languages and fall back
  to English. Switching language should preserve the current page, filters and fragment. Preserve
  the destination through sign-in, account linking and reauthentication.
- Offer a keyboard-accessible language switch before and after sign-in. Set `lang` and
  [`dir` on the server-rendered document](https://www.w3.org/International/questions/qa-html-dir).
  Use logical CSS properties. Isolate mixed-direction names, email addresses, codes and identifiers.
- Translate page titles, forms, validation and status messages, accessibility controls, account and
  admin screens, and transactional email. Pass the initiating language to email and OAuth flows that
  run outside the page route. Use locale-aware dates, numbers and plurals.
- Keep the [global error page](../src/app/global-error.tsx) usable when the root layout and
  translation provider fail. Recover the language and direction independently, with a safe fallback.
  Include a localized title, heading and retry action. Check page errors and missing pages too.
- Use the existing tests to check matching message keys and placeholders, first render without
  JavaScript, language switching and persistence, mixed-direction content, keyboard focus and reflow
  at enlarged text sizes. Cover a Hebrew sign-in and a layout failure with a successful retry. Run
  axe on representative screens in both directions and check the Hebrew manually.

## Account security

Complete these in order with Better Auth. Extend the [authentication guide](04-authentication.md),
[security notifications](04-authentication.md#security-notifications) and tests as each flow ships.

1. **Email address changes** — Require
   [recent authentication](04-authentication.md#recent-authentication), verify the new address
   before switching and notify the previous address. Keep the account's existing provider identities
   intact.
2. **Account recovery** — Require a single-use recovery code and proof of a replacement sign-in
   method before restoring access. For a replacement email, verify the address first. Notify the
   owner after successful recovery. Keep linked Google and GitHub identities intact. A recovery code
   or administrator cannot replace them. OAuth-only deployments rely on provider recovery or another
   connected identity.
3. **Account deletion** — Require recent authentication and explicit confirmation. Explain what will
   be deleted or retained, including
   [personal activity and audit records](03-database.md#event-retention).
4. **Passwordless 2FA compatibility** — Use the `two-factor-authentication-best-practices` skill
   during planning and implementation. Check its availability against the [skill pins](skills.md)
   before starting. Verify the installed
   [Better Auth 2FA plugin](https://better-auth.com/docs/plugins/2fa) with GitHub, Google and email
   one-time codes. Confirm enrollment and management work without a password and that each sign-in
   route requires the second factor before granting access.
5. **Two-factor authentication** — Enforce the second factor for enrolled users across every
   supported sign-in method. Notify the owner when 2FA is enabled or disabled and when recovery
   codes are replaced. Test single-use backup codes for a lost second factor separately from
   recovery after losing the only sign-in method.

### Authenticator app setup

If using [time-based one-time passwords](https://www.rfc-editor.org/rfc/rfc6238.html), evaluate
local QR generation during the 2FA work. This can ship independently of passkeys. Keep setup secrets
out of external QR services, logs and test artifacts. Provide a manual setup option and check that
the QR code remains scannable under display preferences.

Reference filenames to revisit include `totp-setup.ts`, `totp-forms.tsx`, `qr.ts` and
`qrcodegen.ts`. The example wraps a
[QR encoder](https://www.nayuki.io/page/qr-code-generator-library) to produce a black-on-white SVG
locally. The vendored file uses `@ts-nocheck`. Review the upstream source, license, maintenance and
strict TypeScript compatibility before choosing an implementation.

## Custom authentication

Build a second unstyled starter with its own authentication implementation and no Better Auth
dependency. It must support every authentication feature the completed starter offers, including the
same defaults, disabled operations and behavior on failure. Keep the same Next.js, npm, Node.js,
PostgreSQL 19, Drizzle, localization and testing conventions.

### Research before implementation

- Review the [Next.js authentication guidance](https://nextjs.org/docs/app/guides/authentication),
  [OWASP ASVS](https://asvs.owasp.org/),
  [OAuth security best practices](https://www.rfc-editor.org/rfc/rfc9700.html) and current provider
  documentation. Own the application flows and use established cryptographic primitives. Plan for
  independent security review and ongoing maintenance.
- Compare existing implementations of account management inside Next.js and OAuth callbacks handled
  by a separate backend. Review their session handling, invitations, mail limits, reauthentication,
  recovery, 2FA and audit tests. Validate each choice against current standards before reusing code.
  Keep the starter's single-application architecture.
- Decide how to maintain both versions before splitting them. Compare separate templates, branches,
  shared packages in a monorepo and a generator that selects features at project creation. Consider
  how each approach distributes fixes and runs shared tests. Defer tooling, permanent variant
  branches and authentication abstractions until that decision.

### Verify equivalent behavior

Use the completed [authentication guide](04-authentication.md) and
[verification plan](05-delivery.md#verification) as the baseline. Reuse the same behavioral tests
across both implementations wherever possible. Keep implementation-specific checks for storage,
provider integration and transactions.

- **Sign-in and registration** — GitHub, Google and explicitly enabled email codes can each be the
  first or only method. Preserve open, invitation and closed registration, operator-issued
  invitations, revocation, expiry and single-use redemption. SMTP configuration alone never enables
  sign-in.
- **Identity and accounts** — Preserve verified, explicit linking to one account, stable provider
  identities, profile edits and all [account security](#account-security) flows. Matching email
  addresses alone must never connect identities.
- **Sessions and protections** — Preserve expiry, renewal, freshness, session replacement,
  individual and bulk revocation, sign-out and cross-tab updates. Verify rate limits, code expiry,
  concurrent requests, stale forms and privacy on unsuccessful attempts.
- **Administration** — Preserve operator assignment, server-side
  [configurable permissions](04-authentication.md#administrators), directory search and pagination,
  session controls, bans and unbans. Keep display name corrections and ban edits off by default.
  Verify denied operations and conflicting edits.
- **Activity and operations** — Keep personal history, transactional moderation audits, security
  notifications, cleanup jobs and retention rules. Verify delivery and logging failures separately.
- **User experience** — Preserve localized messages, accessibility preferences, keyboard behavior
  and the same browser checks for signed-out users, members and administrators.

The custom variant is ready when both implementations pass the same behavioral checks and the custom
implementation has passed independent security review.

## Astryx

Decide later whether to add
[Astryx](https://github.com/meta/astryx/blob/main/packages/core/README.md) to the Better Auth
version, the custom version, both or neither. Keep the unstyled variants available. Styling and
authentication are independent choices.

If adopted, review the current component, theme, localization and Next.js integration guidance.
Reuse the preference logic and test the rendered components for keyboard access, translated labels,
text resizing, contrast, motion and layout in each supported language. Keep Astryx dependencies out
of unstyled projects.

## Later

- **Manual PostgreSQL backup and restore guide** — Document how to back up PostgreSQL 19, restore
  into a separate database and verify the restored data. Cover both native PostgreSQL and Docker
  Compose. Keep backups manual.
- **Passkeys** — Deferred for all variants. If revisited, follow the
  [explicit linking policy](04-authentication.md#later-sign-in-methods).
- **Durable email delivery** — Consider a PostgreSQL outbox and a worker if pending notifications
  need to survive server restarts.
- **Production maintenance** — When deploying, schedule the
  [cleanup jobs](03-database.md#daily-cleanup) once per database and verify that each runs daily.
  Remove expired sessions and invitations. Delete personal activity and audit events older than the
  configured retention period.
