# Roadmap

Use this roadmap to decide what to build next. The [starter guide](README.md) describes what works
today.

1. **Finish the unstyled Better Auth starter.** Start with [accessibility](#accessibility) testing,
   add the preferences menu and complete [account security](#account-security). This version defines
   the behavior all variants must preserve.
2. **Build the [custom authentication variant](#custom-authentication)** only after both areas are
   complete. Keep the Better Auth version available.
3. **Decide on [Astryx](#astryx)** only after the two unstyled variants have equivalent behavior.

Keep every variant passwordless. Permanently exclude passwords, password resets and administrator
password management. [Passkeys](#later) remain deferred in every variant.

## Accessibility

Every variant includes a localized accessibility menu, available before sign-in. Target
[WCAG 2.2 Level AA](https://www.w3.org/TR/WCAG22/) both with and without custom preferences.
Visitors should never need to open the menu to use the application.

### First PR — Test the existing UI

- Add [`@axe-core/playwright`](https://playwright.dev/docs/accessibility-testing) as a development
  dependency after approval. Reuse the
  [existing browser and authentication suites](05-delivery.md#verification), their signed-in
  sessions and CI. Start with Chromium for scans. Keep the existing cross-browser keyboard, focus,
  accessible description and ARIA snapshot checks.
- Scan rendered pages after each distinct state is ready. Cover signed-out home and sign-in errors,
  email entry and code confirmation, the account and session controls, reauthentication, the admin
  directory and moderation forms, the missing page and both error boundaries. Reuse a small scan
  helper where it avoids duplication.
- Fix confirmed issues and fail CI on applicable violations. Investigate results that need human
  review. Avoid blanket rule exclusions. Keep form contents and credentials out of diagnostics.
- Document manual checks for keyboard navigation, visible focus, screen-reader announcements, form
  errors, forced colors and reduced motion. Verify that users can paste the entire email sign-in
  [code](https://www.w3.org/WAI/WCAG22/Understanding/accessible-authentication-minimum.html). Check
  browser zoom,
  [text enlargement to 200%](https://www.w3.org/WAI/WCAG22/Understanding/resize-text.html),
  [text spacing overrides](https://www.w3.org/WAI/WCAG22/Understanding/text-spacing.html) and
  [reflow at 320 CSS pixels](https://www.w3.org/WAI/WCAG22/Understanding/reflow.html).

Follow the
[GOV.UK testing guide](https://design-system.service.gov.uk/accessibility/accessibility-strategy/)
by combining automation, manual checks and feedback from people who use assistive technology. A
clean scan alone cannot establish conformance. Apply the same checks to new account flows.

### Second PR — Add visitor preferences

Make settings easy to find on desktop and mobile. Start with a native
[`<details>`](https://developer.mozilla.org/en-US/docs/Web/HTML/Reference/Elements/details) element,
a translated `<summary>`, labeled controls and a reset button. Keep focus visible and predictable
when opening, closing and resetting. Avoid covering page controls. Add a skip link to the main
landmark when repeated navigation precedes it. Follow the
[existing UI conventions](01-architecture.md#application-boundary).

| Preference      | Expected behavior                                                           |
| --------------- | --------------------------------------------------------------------------- |
| Text size       | Offer four sizes up to 200%. Keep zoom available. Check forms at each size. |
| High contrast   | Include links, controls and focus indicators. Respect forced colors.        |
| Grayscale       | Keep controls usable. Convey status and errors with text as well as color.  |
| Highlight links | Emphasize links that visitors can already recognize by default.             |
| Readable font   | Offer a system sans-serif font that supports the active language.           |
| Text spacing    | Increase spacing without clipping or overlapping text.                      |
| Reduced motion  | Honor system settings and let visitors turn off nonessential motion.        |
| Large cursor    | Enlarge the pointer where supported and keep a native fallback.             |

#### Preference storage and rendering

- Keep settings, controls and preference CSS together in `src/features/accessibility/`. Use the
  existing [provider entry point](../src/app/providers.tsx) for shared React state. Keep messages in
  next-intl. Allow applications to change the menu's appearance and placement independently.
- Save only preferences in one browser cookie, independent of authentication, accounts and the
  database. Validate known values and ignore malformed or unknown entries. Reset clears the cookie
  and restores defaults, including system preferences.
- Read the [cookie in the root layout](https://nextjs.org/docs/app/api-reference/functions/cookies)
  and render the corresponding `data-a11y-*` attributes on `<html>` with matching initial React
  state. The existing [nonce policy](07-security.md#script-restrictions) already requires dynamic
  rendering. Avoid a separate inline initialization script or a flash of default settings.
- Apply changes immediately. Sync open tabs with
  [`BroadcastChannel`](https://developer.mozilla.org/en-US/docs/Web/API/Broadcast_Channel_API) where
  supported. Keep the default UI unstyled and limit CSS to accessibility behavior. Avoid third-party
  overlays.
- Test first render, reload, navigation, changes in another tab and reset. Check combinations such
  as enlarged text with spacing and high contrast with grayscale, including the menu itself.

Use
[W3C personalization guidance](https://www.w3.org/WAI/WCAG2/supplemental/patterns/o8p04-interface/)
and [Fluid UI Options](https://docs.fluidproject.org/infusion/development/UserInterfaceOptionsAPI)
as design references. Check keyboard behavior against the
[ARIA Authoring Practices](https://www.w3.org/WAI/ARIA/apg/) and verify
[Next.js route announcements](https://nextjs.org/docs/architecture/accessibility).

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
