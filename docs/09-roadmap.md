# Roadmap

Use this roadmap to decide what to build next. The [starter guide](README.md) describes what works
today. Start with the [framework review](#framework-review) before changing application code.

1. **Finish the unstyled Better Auth starter.** Follow the accessibility menu with
   [English and Hebrew](#english-and-hebrew), then complete [account security](#account-security).
   This version defines the behavior all variants must preserve. After Hebrew, consider an
   [optional Astryx comparison](#early-astryx-comparison) without delaying account security.
2. **Improve [observability and error recovery](#observability-and-error-recovery)** after account
   security. Keep recovery usable without a monitoring service.
3. **Investigate
   [Cache Components and CSP](learning/tasks.md#partial-prefetching-and-script-nonces).** Decide
   which rendering approach preserves script protection before building the example.
4. **Build a [removable to-do example](#to-do-example)** with the unstyled Better Auth starter. Use
   it to learn how a feature works from the browser through PostgreSQL and back.
5. **Build the [custom authentication variant](#custom-authentication)** and verify equivalent
   behavior with the same account and task scenarios. Keep the Better Auth version available.
6. **Decide on [Astryx](#astryx)** only after the two unstyled variants have equivalent behavior.
7. **Evaluate [optional examples](learning/tasks.md#optional-examples)** individually as useful
   learning projects.

Keep every variant passwordless. Permanently exclude passwords, password resets and administrator
password management. [Passkeys](#later) remain deferred in every variant.

At each dependency upgrade,
[revisit experimental features](02-technology-stack.md#review-experimental-features-on-upgrades) and
migrate adopted features to stable APIs as they become available. Before the next Next.js major
upgrade, recheck
[Partial Prefetching and script nonces](learning/tasks.md#partial-prefetching-and-script-nonces).
Verify that the initial HTML and its security policy still agree on every request.

## Framework review

Finish one step before starting the next. Compare the installed Next.js 16 and React 19
documentation with current official guidance and relevant
[project skills](skills.md#choosing-skills). Explain what to keep or change and why. Implement,
document and verify agreed changes in focused PRs. Resolve independent review findings and merge
with approval. If the current behavior already meets the goal, record why and move on.

Defer a finding only when it belongs to a later step or needs a feature that does not exist yet.
Record it **under the receiving step or feature** with the reason, when to revisit it and how to
verify the result. Check those items again before closing that step.

### Step 1. Configuration, routing and Proxy

Keep [locale-prefixed URLs](01-architecture.md#language-and-navigation), shared route names,
automatic alternate links and no language cookie. Keep the current Proxy handling for API paths,
static files and unmatched documents so HTML 404s retain script nonces. Verify alternate links with
two locales during [English and Hebrew](#english-and-hebrew).

[Next.js 16.5](https://nextjs.org/blog/next-16-5) already enables Turbopack cache cleanup. Keep the
current TypeScript handlers and build defaults.

### Step 2. Server and Client Components

Review composition, client boundaries and data passed to the browser.

- **Translations.** Compare the raw `EmailOtp` messages passed by the
  [home](../src/app/[locale]/page.tsx) and [account](../src/app/[locale]/account/page.tsx) pages
  with [labels translated on the server][intl-components]. Check formatting, missing labels and what
  reaches the browser. Keep the provider scoped to `Accessibility` and `Errors`. Use synchronous
  components for presentation where practical and keep asynchronous reads on the server.
- **Sentence structure.** Review the
  [session legends](../src/app/[locale]/account/other-sessions.tsx) and similar fragments against
  [next-intl's design principles](https://next-intl.dev/docs/design-principles). Try a complete
  message with [`t.rich()`](https://next-intl.dev/docs/usage/translations#rich-text) so translators
  can reorder the dates and punctuation while preserving both `<time>` elements.

### Step 3. Data fetching, metadata and rendering

Review caching, streaming and loading states alongside these checks.

- **Metadata.** Check [localized titles][intl-metadata] on direct loads, navigation and errors.
  Decide whether account and admin pages should explicitly request
  [`noindex`](https://nextjs.org/docs/app/api-reference/functions/generate-metadata#robots). Keep
  authorization independent of indexing. Public metadata belongs with the
  [to-do example](#to-do-example).
- **Loading the account page.** The [page](../src/app/[locale]/account/page.tsx) finishes the
  provider lookup before rendering [other sessions](../src/app/[locale]/account/other-sessions.tsx).
  Measure both reads on a fresh session. If the wait matters, try
  [parallel fetching](https://nextjs.org/docs/app/getting-started/fetching-data) after
  authentication. Preserve the stale-session guard, redirect status and independent failures.

### Step 4. React state, hooks and effects

Review [state ownership](learning/forms.md#review-the-existing-starter) and the React Compiler.
Compare [React's `use` API][react-use] in the accessibility context with `useContext`, server
`await` and subscriptions. Check for duplicated or derived state and unnecessary synchronization.
Compare [browser-only rendering, effects and subscriptions][browser-state] before changing the
preference provider or focus handling.

### Step 5. Forms and validation

Review each field's
[controlled or uncontrolled behavior](learning/forms.md#choose-field-ownership-and-validation-together)
alongside live, blur and submit validation. Trace Server Actions, pending feedback, errors,
messages, resets and retries. For field-specific Zod messages, consider a
[per-parse error map][intl-actions] using the validated request locale. Check that invalid
submissions preserve the intended draft.

### Step 6. Authentication and sessions

Review session changes across tabs. Check open account and admin forms after sign-out,
reauthentication and account switching. Verify stale submissions cannot modify another session's
data.

### Step 7. Failures and recovery

Review expected failures, error boundaries and retries. Keep the
[global error page](../src/app/global-error.tsx) usable when its normal providers fail. Verify
recovery without a monitoring service. Add reporting in the
[observability phase](#observability-and-error-recovery).

### Step 8. Accessibility

Review focus, announcements and new React DOM APIs. Check keyboard navigation and feedback during
validation and recovery using the [accessibility checks](05-delivery.md#accessibility).

### Step 9. Bundle analysis and runtime performance

Check whether the [English bundle baseline](skills.md#performance-review) still represents the
reviewed code and tool versions. Refresh it if needed. Measure the browser's page data separately.
Record the routes and conditions so the comparison can be repeated after Hebrew.

If builds or development are slow, measure the bottleneck before trying
[lazy compilation or worker threads](https://nextjs.org/blog/next-16-4). Compare timings under the
same conditions.

[browser-state]: learning/forms.md#when-does-a-component-need-the-browser
[intl-components]: https://next-intl.dev/docs/environments/server-client-components
[intl-metadata]:
  https://next-intl.dev/docs/environments/actions-metadata-route-handlers#metadata-api
[react-use]: learning/react-state-and-sessions.md#when-should-i-call-reacts-use-api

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
  Include a localized title, heading and retry action. Check
  [page errors and missing pages](https://next-intl.dev/docs/environments/error-files) too.

Use the existing [test suites](05-delivery.md#development-commands) with real
[next-intl messages](https://next-intl.dev/docs/environments/testing). Cover representative flows in
each language without repeating the entire suite.

- **Node.js** — Compare catalog keys and ICU arguments. Format representative dates, numbers and
  plurals in both languages and check for formatting errors.
- **HTTP** — With Hebrew preferred in
  [`Accept-Language`](https://next-intl.dev/docs/routing/middleware#locale-detection), check that
  `/` redirects to `/he` and `/en` stays in English. With only an unsupported language such as `fr`,
  check that `/` redirects to `/en`. Check the `Link` header on both localized pages for `hreflang`
  values `en`, `he` and `x-default` pointing to `/en`, `/he` and `/` respectively. Verify that
  neither the redirect nor the pages set a language cookie.
- **Browser** — Check localized titles, initial rendering without JavaScript, switching and
  reloading, mixed-direction content, keyboard focus and reflow at enlarged text sizes. As an
  administrator, switch from `/en/admin?status=active#search` to Hebrew. Verify the URL is
  `/he/admin?status=active#search` and the active filter still applies. Switch languages with a
  [Server Action error][intl-actions] visible and check for stale feedback. Cover a layout failure
  and retry. Run axe in both directions and check the Hebrew manually.
- **Authentication** — Complete a Hebrew sign-in with an English browser preference. Check the
  destination and the subject and body of the captured email.
- **Performance** — Repeat the Step 9 measurements on the same routes in English and Hebrew. Check
  which messages each page sends to the browser and explain any increase.

**What should visitors see if a translation fails?** In a test fixture, remove a Hebrew button
label, then separately omit a required formatting value. Distinguish `IntlErrorCode.MISSING_MESSAGE`
from formatting errors. By default, next-intl logs the failure and displays the message key. Try
[`getMessageFallback`][intl-errors] and check that the button keeps a meaningful visible and
accessible name. Keep diagnostics out of the UI.

Decide during Hebrew implementation whether to supply English for missing messages when loading the
catalog. Compare this with localized fallback text for unexpected failures. Check the original
catalogs before merging any defaults so missing keys and mismatched placeholders still fail tests.

In a separate Hebrew fixture, remove `EmailOtp.email`. Check how Step 2 supplies labels to the
[email code form](../src/features/auth/email-otp-form.tsx). A raw catalog lookup bypasses
`getMessageFallback`. Verify that catalog validation catches the missing key. Render the sign-in
form with the chosen fallback and check the email input's visible label and accessible name. If a
label gains a plural or variable, format it with
[next-intl](https://next-intl.dev/docs/usage/translations) and verify the rendered Hebrew. Keep
[production reporting](#observability-and-error-recovery) separate.

[intl-actions]:
  https://next-intl.dev/docs/environments/actions-metadata-route-handlers#server-actions
[intl-errors]: https://next-intl.dev/docs/usage/configuration#error-handling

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
- **Task ownership** — Run the same task and draft tests across both variants. Check account
  switches, expired sessions and deletion of an account that owns data.

The custom variant is ready when both implementations pass the same behavioral checks and the custom
implementation has passed independent security review.

## Observability and error recovery

Revisit after [account security](#account-security). Keep recovery available in every variant
without a monitoring account. Review the installed Next.js APIs before implementation.

1. **Choose how to collect errors.** Start with structured server logs. Evaluate
   [Sentry](https://docs.sentry.io/platforms/javascript/guides/nextjs/manual-setup/) for optional
   centralized reporting. Consider a browser reporting endpoint only if self-hosting requires one.
   Keep operational errors separate from personal activity and moderation audits. Avoid building an
   error tracking service in PostgreSQL.
2. **Report server failures.** Use
   [`onRequestError`](https://nextjs.org/docs/app/api-reference/file-conventions/instrumentation) in
   `src/instrumentation.ts` for unexpected failures in rendering, Route Handlers, Server Actions and
   Proxy. When the app catches a failure, such as a security email that failed to send, report it
   there. Keep expected validation failures and ordinary 404s out of alerts.
3. **Report browser failures.** Use
   [`src/instrumentation-client.ts`](https://nextjs.org/docs/app/api-reference/file-conventions/instrumentation-client)
   for uncaught errors and unhandled promise rejections. Use the `error` prop in
   [page](../src/app/[locale]/error.tsx) and [global](../src/app/global-error.tsx) error boundaries
   for caught rendering failures. Narrow the thrown value from `unknown`. Use `error.digest` when
   available to match server logs and avoid counting the same failure twice.
4. **Keep working sections usable.** Try
   [`catchError()`](https://nextjs.org/docs/app/api-reference/functions/catchError) around the
   accessibility menu so a rendering failure leaves the skip link and page available. Evaluate
   separate boundaries for other sessions and sign-in methods. Handle expected failures and event
   handler errors locally. Prefer `retry()` to fetch fresh data. Use `reset()` only when rendering
   again without fetching is sufficient. Test localized controls, keyboard focus and preservation of
   edits outside the failed section.
5. **Verify production monitoring.** Group recurring errors, identify the affected release and alert
   on spikes. Evaluate private source maps for debugging. Check uptime externally and alert
   separately on failed or missed [cleanup jobs](08-deployment.md#schedule-database-cleanup). Try
   [`useReportWebVitals()`][vitals] locally for
   [loading, responsiveness and layout stability](https://web.dev/articles/vitals). Use a small
   Client Component with a stable callback to avoid duplicate reports. Evaluate which metrics to
   collect before sending anything. Exclude raw performance entries and page URLs. Consider
   [OpenTelemetry](https://nextjs.org/docs/app/guides/open-telemetry) for slow requests.

[vitals]: https://nextjs.org/docs/app/api-reference/functions/use-report-web-vitals

**How do we notice translation failures?** Use [next-intl's `onError`][intl-errors] to report
missing messages separately from formatting failures. Client Components inherit neither `onError`
nor `getMessageFallback` from the [server request configuration](../src/i18n/request.ts). Define the
callbacks in a Client Component wrapping `NextIntlClientProvider` for client messages. Repeat the
[translation checks](#english-and-hebrew) on a server-rendered page and in the accessibility menu.
Verify consistent feedback and deduplicate reports. Record only the locale, error code and known
message identifier. Exclude raw errors, message text and interpolation values.

**Does a failure cluster in one browser?** When investigating a compatibility issue, try
[`userAgent()`](https://nextjs.org/docs/app/api-reference/functions/userAgent) on a synthetic
request. For `onRequestError`, check the installed `next/server` export `userAgentFromString`
because the hook supplies a header record. Evaluate an allowlist of browser families with an unknown
fallback for operational errors only. Never log the full result, which includes the raw header. Keep
personal activity and admin audits unchanged. Treat
[browser detection](https://developer.mozilla.org/en-US/docs/Web/HTTP/Guides/Browser_detection_using_the_user_agent)
as a hint and never use it to grant access.

Apply the [privacy rules](07-security.md#secrets-and-access) to logs, reports and traces. Prefer
route patterns over raw URLs. Exclude credentials, codes, cookies, request headers and form data.
Keep diagnostics out of the UI. Use synthetic failures to verify redaction, duplicate suppression
and alert delivery. Verify that a monitoring outage leaves sign-in and recovery working.

Consider
[preserving the last rendered HTML](https://nextjs.org/docs/app/api-reference/file-conventions/error#graceful-error-recovery-with-a-custom-error-boundary)
with a visible warning only for read-only public content that remains useful without JavaScript.
Avoid restoring stale account data, admin controls or forms after a rendering failure.

## To-do example

Build a small private task list in [independently reviewable steps](learning/tasks.md). Start with
[forms and state](learning/forms.md), then cover ownership, editing, completion, filtering, dates,
concurrent changes, drafts and recovery. Use a task detail page to explore
[breadcrumbs and navigation feedback](learning/tasks.md#breadcrumbs-and-navigation-feedback). Keep
English, Hebrew, keyboard access and meaningful failure tests part of each step. Try experimental
APIs in isolation before considering adoption.

Practice
[repeated edits while a save is pending](learning/forms.md#what-if-someone-changes-a-task-twice) and
[loading and reconnecting](learning/tasks.md#responsive-task-pages) with the task list. Compare the
reference apps one behavior at a time. Keep durable offline editing optional.

If adding public templates, use the
[sitemap exercise](learning/tasks.md#which-pages-belong-in-a-sitemap) to check canonical URLs,
social previews and language links as translations are published or withdrawn. Keep private tasks
out of the sitemap.

For each feature, record the question it answers, the alternatives, the decision and its limits.
Link the official references, implementation and regression tests. Revisit earlier starter features
when they already illustrate a choice. Keep the guide useful even after removing the example.

Keep task-specific code together. Document how to omit the routes, navigation, translations,
database objects and tests from a new app. Verify that accounts and administration still work
without tasks. Document migration of an existing database separately from starting a new one.

## Astryx

Decide later whether to add
[Astryx](https://github.com/meta/astryx/blob/main/packages/core/README.md) to the Better Auth
version, the custom version, both or neither. Keep the unstyled variants available. Styling and
authentication are independent choices.

Keep next-intl in every variant. It owns locale routing, application copy, formatting, Server Action
feedback and email. Astryx can [translate its own component strings][astryx-i18n] using the same
active locale. Removing a UI library should leave application localization intact.

[astryx-i18n]: https://astryx.atmeta.com/docs/internationalization

### Early Astryx comparison

After the unstyled English and Hebrew flows work, consider one disposable comparison before
committing to a styled variant. Get approval before installing anything. Follow the
[published package setup](https://astryx.atmeta.com/docs/getting-started) and
[Next.js example](https://github.com/meta/astryx/tree/main/apps/example-nextjs). Keep the
experiment's dependencies, generated instructions and CSS outside the unstyled starter.

- Reuse the [display-name form](../src/app/[locale]/account/display-name-form.tsx) and its Server
  Action. Compare the native uncontrolled field with Astryx's [controlled TextInput][astryx-input].
  Verify the installed props, submitted name and value, native constraints, Enter, pending feedback,
  rejected drafts, focus and submission before hydration. Decide
  [when to validate](learning/forms.md#choose-field-ownership-and-validation-together) independently
  of which component owns the value.
- Keep the URL as the language source. Supply the same language to next-intl and the
  [Astryx provider](https://astryx.atmeta.com/docs/internationalization). Check how the
  [Hebrew catalog][astryx-he] maps to `he`. Verify built-in labels, accessible names, keyboard
  direction and overlay placement against the server-rendered `lang` and `dir`.
- Try [Light, Dark and System][astryx-theme]. Check the first paint, focus indicators, text at 200%,
  forced colors and reduced motion with the reset and theme CSS loaded. Compare the
  [bundle and page payload](skills.md#performance-review) with the same unstyled page. Record what
  would have to change before deciding whether to expand the experiment.

[astryx-input]: https://github.com/meta/astryx/blob/main/packages/core/src/TextInput/TextInput.tsx
[astryx-he]: https://github.com/meta/astryx/blob/main/packages/core/locales/he-IL.json
[astryx-theme]: learning/react-state-and-sessions.md#how-do-light-dark-and-system-work-with-astryx

### Styled variants

If adopted, review the current component, theme, localization and Next.js integration guidance.
Reuse the preference logic and test the rendered components for keyboard access, translated labels,
text resizing, contrast, motion and layout in each supported language. Keep Astryx dependencies out
of unstyled projects. Try [view transitions](learning/tasks.md#motion-and-navigation) with both
reading directions and the existing reduced-motion preferences.

## Later

- **Image optimization** — If the starter begins optimizing user uploads, revisit image optimization
  safe mode and check how it handles supported and invalid images.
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
