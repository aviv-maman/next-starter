# Roadmap

Follow this order. The [starter guide](README.md) describes what works today.

1. **Implemented.** [English and Hebrew](#english-and-hebrew) pages, language switching, RTL
   rendering and localized transactional email. Keep both languages working in new flows.
2. **Complete [account security](#account-security)** in the unstyled Better Auth starter. Begin
   with email address changes.
3. **Build the [functional to-do list](#to-do-example).** Keep it private and removable. Use the
   existing rendering and caching configuration.
4. **Resume the [framework review](#framework-review)** at
   [Step 3B](#3b-streaming-and-loading-feedback), then complete Steps 4–9. Compare the account and
   task flows when deciding which patterns to reuse.
5. **Build the [custom authentication variant](#custom-authentication)** and verify equivalent
   behavior with the same account and task scenarios. Keep the Better Auth version available.
6. **Decide on [Astryx](#astryx)** after the two unstyled variants have equivalent behavior.

Use the [preference plan](learning/preferences.md#which-setting-goes-where) as each feature ships.
Keep [optional examples](learning/tasks.md#optional-examples) separate from these milestones.

Keep every variant passwordless. Permanently exclude passwords, password resets and administrator
password management. [Passkeys](#later) remain deferred in every variant.

At each dependency upgrade,
[revisit experimental features](02-technology-stack.md#review-experimental-features-on-upgrades) and
migrate adopted features to stable APIs as they become available. Before the next Next.js major
upgrade, recheck
[Partial Prefetching and script nonces](learning/tasks.md#partial-prefetching-and-script-nonces).
Verify that the initial HTML and its security policy still agree on every request.

For each feature and review step, compare the installed Next.js 16 and React 19 documentation with
current official guidance and relevant [project skills](skills.md#choosing-skills). Review the
existing code, explain the alternatives and agree on a plan before editing the implementation.
Implement, document and verify agreed changes in focused PRs. Resolve independent review findings
and merge with approval. If the current behavior already meets the goal, record why and move on.

Defer a finding only when it belongs to a later step or needs a feature that does not exist yet.
Record it **under the receiving step or feature** with the reason, when to revisit it and how to
verify the result. Check those items again before closing that step.

## Framework review

Steps 1, 2 and 3A are complete. While the review is paused, apply the relevant guidance as each
feature ships. Save the cross-feature comparisons for the review. Resume with 3B once the
[functional list](#to-do-example) works, then finish one review step at a time.

### Step 1. Configuration, routing and Proxy

Keep [locale-prefixed URLs](01-architecture.md#language-and-navigation), shared route names and
automatic alternate links. Keep the current Proxy handling for API paths, static files and unmatched
documents so HTML 404s retain script nonces. Verify alternate links with two locales during
[English and Hebrew](#english-and-hebrew).

[Next.js 16.5](https://nextjs.org/blog/next-16-5) already enables Turbopack cache cleanup. Keep the
current TypeScript handlers and build defaults.

### Step 2. Server and Client Components

Keep [client entry points](01-architecture.md#application-boundary) close to the interaction. The
[home](../src/app/[locale]/page.tsx) and [account](../src/app/[locale]/account/page.tsx) pages pass
[translated labels][intl-components] for the current email operation. Keep the shared provider
scoped to `Accessibility` and `Errors`. Follow
[next-intl's design principles](https://next-intl.dev/docs/design-principles) for complete messages
such as the [session timestamps](../src/features/auth/session-times.tsx).

### Step 3. Data fetching, metadata and rendering

#### 3A. Account reads and private metadata

Keep the [account reads](01-architecture.md#loading-the-account-page) independent after
authentication. Preserve the freshness check on other sessions and test each lookup failure
independently. Follow the
[caching and streaming rules](02-technology-stack.md#server-reads-and-writes) to preserve redirects,
HTTP 404s and per-request data. Verify `noindex` in the authenticated account HTML before hydration.
Check [localized titles][intl-metadata] and `noindex` on private pages during navigation. Recheck
titles and errors in both languages during [English and Hebrew](#english-and-hebrew). Public
template metadata belongs with the [to-do example](#to-do-example).

#### 3B. Streaming and loading feedback

Compare slow account and task pages using the
[account experiment](learning/tasks.md#when-can-i-edit-my-profile). Start with independent
`Suspense` boundaries around sign-in methods and other sessions after access checks. Keep the
profile usable while either read is pending. Compare framework support for complete initial HTML and
progressive client navigation with the experimental request header approach. Discuss the trade-offs
before choosing an implementation. Revisit
[Cache Components and CSP](learning/tasks.md#partial-prefetching-and-script-nonces) separately from
ordinary streaming. Verify script protection before changing either setting.

- Preserve HTTP 307 and 404 responses, per-request script nonces and working native forms. Check
  direct visits, reloads and in-app navigation with slow reads in both orders.
- Use localized, accessible loading feedback. Reserve space and verify reflow, focus and unsaved
  input as each section appears in English and Hebrew. Check slow, failed and successful reads
  separately.
- Repeat the [browser checks](learning/tasks.md#how-do-i-check-the-loading-experience) and record
  the decision, limitations and regression coverage. Keep artificial delays in disposable builds.

### Step 4. React state, hooks and effects

Review [state ownership](learning/forms.md#review-the-existing-starter) and the React Compiler.
Compare [React's `use` API][react-use] in the accessibility context with `useContext`, server
`await` and subscriptions. Check for duplicated or derived state and unnecessary synchronization.
Compare [browser-only rendering, effects and subscriptions][browser-state] before changing the
preference provider or focus handling.

### Step 5. Forms and validation

Use native HTML, React Actions, Next.js and the existing Zod schemas. Keep form libraries out of the
starter. Apply the [form decisions](learning/forms.md#how-should-a-form-submit) as each feature
ships. Once the task editor exists, [review every flow](learning/forms.md#walk-through-each-flow)
against it. Include passwordless registration, code retries and session controls. Compare the
directory's GET form with `next/form` separately from live search. Check Clear, history, pagination
and both locales with and without JavaScript.

Review each field's
[controlled or uncontrolled behavior](learning/forms.md#choose-field-ownership-and-validation-together)
alongside live, blur and submit validation. Trace Server Actions, pending feedback, errors,
messages, resets and retries. For field-specific Zod messages, consider a
[per-parse error map][intl-actions] using the validated request locale. Check that invalid
submissions preserve the intended draft.

Implement [unsaved-change protection](learning/forms.md#protecting-unsaved-changes) in a focused PR
here. The working task editor gives us create and edit flows to compare with the profile and
moderation forms before choosing a shared design. Start with the
[display-name experiment](learning/forms.md#when-is-a-display-name-unsaved), then compare the admin
name, ban reason and duration with task edits. Check reverts, rejected saves, remote updates and
saving one of two edited forms. Test Cancel and Leave on language switches and in-app links. Verify
sign-out, expiry and account changes without carrying drafts across accounts. Keep
[persistent task drafts](learning/tasks.md#4-save-private-drafts) separate from navigation warnings.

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
loading, validation and recovery using the [accessibility checks](05-delivery.md#accessibility).

### Step 9. Bundle analysis and runtime performance

Repeat the [bundle and page data measurements](skills.md#performance-review) in both languages for
account and task routes. Record the routes, tool versions and conditions. Compare matching routes
with the baseline captured during localization. Repeat the account measurements with concurrent
requests against the four-connection pool. Compare time to usable controls with total response time
and throughput.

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

- When adding a theme, save Light, Dark or System in a
  [browser cookie](learning/preferences.md#why-a-theme-cookie). Follow `prefers-color-scheme` in
  System mode. Test first paint with scripts delayed and verify that resetting accessibility
  preferences leaves the theme and language unchanged.
- When adding translucent backgrounds, keep them opaque by default. Enable translucency only for
  `prefers-reduced-transparency: no-preference` so unsupported browsers keep the opaque fallback.

## English and Hebrew

Keep [English and Hebrew routing](01-architecture.md#language-and-navigation) working in every
variant as account features are added.

### Hebrew writing convention

Address the reader in **masculine singular** throughout the UI, accessible labels, instructions,
errors and email. Follow the grammatical role of the English source. Translate commands as
imperative verbs, keep noun labels as nouns and preserve the tense of status messages. Use normal
Hebrew agreement with the subject when describing a result.

| English source      | Hebrew          | Role       |
| ------------------- | --------------- | ---------- |
| Save display name   | שמור שם תצוגה   | Command    |
| Send sign-in code   | שלח קוד כניסה   | Command    |
| Try again           | נסה שוב         | Command    |
| Sign out            | התנתק           | Command    |
| Display name        | שם תצוגה        | Noun label |
| My account          | החשבון שלי      | Heading    |
| Display name saved. | שם התצוגה נשמר. | Result     |

### Implementation order

Use five focused language PRs. Check each change as it ships.

1. **Implemented.** [English baseline](skills.md#performance-review), Hebrew catalogs, RTL rendering
   and [translation validation](../tests/messages.test.ts).
2. **Implemented.**
   [Language switching and browser preference](01-architecture.md#language-and-navigation). The URL
   determines the page language. Switching languages currently discards unsaved edits without a
   warning. Address this in [Step 5](#step-5-forms-and-validation) after the task editor exists.
3. **Implemented.** Store the [account preference](03-database.md#account-preferences) for
   [security notifications](04-authentication.md#security-notifications) separately from the
   session. See the
   [storage and loading comparison](learning/preferences.md#how-should-the-account-page-load-preferences).
4. **Implemented.** Carry the initiating language through
   [email codes](04-authentication.md#email-codes),
   [OAuth returns and authentication errors](04-authentication.md#sign-in).
5. **Implemented.** Verified bilingual journeys, keyboard navigation, reflow and axe checks.
   [Account](../tests/auth/sessions.test.ts) and [admin](../tests/auth/admin.test.ts) tests compare
   both localized timestamps and their ISO values with PostgreSQL. Keep the
   [payload comparison](skills.md#performance-review) for Step 9. Manual screen-reader and browser
   zoom checks remain open.

### Maintaining both languages

- Keep English as the [TypeScript source](../src/i18n/global.d.ts). Update both languages together,
  including shared error messages and email templates. Keep the account's notification language
  independent of the page requesting an email code.
- Check [mixed-direction content](https://www.w3.org/International/questions/qa-html-dir) in
  context. Use `dir="auto"` for free text and `<bdi>` for inserted names. Verify the order of email
  addresses, six-digit codes with a leading zero, invitation codes, IDs and file paths.

### Requirements across the five PRs

- Use `/en/account` and `/he/account`. Keep route names shared. Enable a persistent next-intl locale
  cookie with a one-year lifetime. Follow the
  [language precedence](learning/preferences.md#which-language-wins) for unprefixed visits. An
  explicit URL always wins. Preserve the page, filters and fragment when switching languages and the
  destination through sign-in, linking and reauthentication.
- Offer a keyboard-accessible language switch before and after sign-in. Set `lang` and
  [`dir` on the server-rendered document](https://www.w3.org/International/questions/qa-html-dir).
  Use logical CSS properties. Isolate mixed-direction names, email addresses, codes and identifiers.
- Translate page titles, forms, validation and status messages, accessibility controls, account and
  admin screens, and transactional email. Preserve the form's localized success and error URLs in
  OAuth state. For email codes, check `X-Auth-Locale` against the supported languages and fall back
  to English. Use locale-aware dates, numbers and plurals.
- Add the [account preferences table](learning/preferences.md#when-do-we-add-a-table) with an
  explicit email language setting. Use it first for
  [security notifications](04-authentication.md#security-notifications) when someone connects a
  sign-in method. Verify delivery in the recipient's saved language without browser cookies and
  English fallback when unset. Opening a link or changing the page language must never update this
  setting.
- Keep the [global error page](../src/app/global-error.tsx) usable when the root layout and
  translation provider fail. Recover the language and direction independently, with a safe fallback.
  Include a localized title, heading and retry action. Check
  [page errors and missing pages](https://next-intl.dev/docs/environments/error-files) too.

### Verification

Use the existing [test suites](05-delivery.md#development-commands) with real
[next-intl messages](https://next-intl.dev/docs/environments/testing). Cover representative flows in
each language without repeating the entire suite.

- **Node.js** — Compare the original catalog keys, ICU syntax and arguments before applying
  fallbacks. Test dates, numbers and the Hebrew plural forms in `Admin.days` with 1, 2 and 7 (`one`,
  `two`, `other`). In a next-intl 4.17.5 probe, `t.rich` accepted missing and duplicate timestamp
  tags without errors. Require `signedIn` and `expires` exactly once each in `Account.sessionTimes`,
  in either order. Test both failure cases. Compare the existing Node tests with
  [catalog validation tools](https://next-intl.dev/docs/workflows/messages) before proposing a
  dependency.
- **HTTP** — With no saved preference and Hebrew preferred in
  [`Accept-Language`](https://next-intl.dev/docs/routing/middleware#locale-detection), check that
  `/` redirects to `/he` and `/en` stays in English. With only an unsupported language such as `fr`,
  check that `/` redirects to `/en`. Check the `Link` header on both localized pages for `hreflang`
  values `en`, `he` and `x-default` pointing to `/en`, `/he` and `/` respectively. Verify a
  supported cookie wins over the browser on `/`, an explicit prefix wins over both and an
  unsupported or expired cookie falls back to negotiation.
- **Browser** — Check localized titles, initial rendering without JavaScript, switching and
  reloading, mixed-direction content, keyboard focus and reflow at enlarged text sizes. As an
  administrator, switch from `/en/admin?status=active#search` to Hebrew. Verify the URL is
  `/he/admin?status=active#search` and the active filter still applies. Switch languages with a
  [Server Action error][intl-actions] visible and check for stale feedback. Cover a layout failure
  and retry. Test returning to `/` after switching, opening a shared link in another language and
  blocking cookies. Run axe in both directions and check the Hebrew manually.
- **Authentication** — Complete a Hebrew sign-in with an English browser preference. Check the
  destination and the subject and body of the captured email. Verify that the sign-in and expiry
  times read correctly in RTL on both account and admin pages and retain their ISO values.
- **Performance** — Compare the same routes in both languages against the refreshed baseline.
  Measure page data separately from bundles and explain which messages reach the browser. Keep the
  results for Step 9.

**Translation failure checks.** When changing the
[fallback policy](01-architecture.md#language-and-navigation), remove `EmailOtp.email` and
`EmailOtp.request` from a disposable Hebrew catalog. Check that raw validation fails and the form
still shows the English input and button labels with matching accessible names. Separately, try
passing `{}` instead of the required provider. In next-intl 4.17.5 this triggered localized
feedback, while omitting the values argument entirely displayed `{provider}` without an error. Keep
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
   intact. Require access to both inboxes for a routine change. Review the
   [server flow](04-authentication.md#email-address-changes) first, then add the English and Hebrew
   account form with keyboard, RTL, reauthentication and error checks.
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

Revisit during [Step 7](#step-7-failures-and-recovery). Keep recovery available in every variant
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

**How do we notice translation failures in production?** The
[shared handlers](../src/i18n/error-handling.ts) already distinguish missing messages from
formatting errors in the console. When connecting [next-intl's `onError`][intl-errors] to
monitoring, deduplicate reports from server rendering and hydration. Repeat the
[translation checks](#english-and-hebrew) on a server-rendered page and in the accessibility menu.
Record only the locale, error code and a known message identifier if available. Exclude raw errors,
message text and interpolation values.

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

Build a small private task list in [independently reviewable steps](learning/tasks.md). The first
milestone is complete when someone can create, view, edit, complete, delete and filter their own
tasks and set due dates. Verify ownership across accounts and what happens to tasks on account
deletion. Then resume [Step 3B](#3b-streaming-and-loading-feedback).

Use task filters and pagination to practice URL state. Add the
[task preference exercises](learning/tasks.md#practice-preferences-with-tasks) in small follow-ups
using the working list during the framework review. In Step 4, use
[simulated exchange rates](learning/tasks.md#when-would-exchange-rates-need-a-subscription) to
compare React state and external subscriptions. Include currency and estimated costs, dates and
units, notifications, layout, tabs, dialogs and drafts. Keep these exercises removable.

Use the working list to study [forms and state](learning/forms.md), concurrent changes, drafts and
recovery during the review. Use a task detail page to explore
[breadcrumbs and navigation feedback](learning/tasks.md#breadcrumbs-and-navigation-feedback). Keep
English, Hebrew, keyboard access and meaningful failure tests part of each step. Try experimental
APIs in isolation before considering adoption.

Practice
[repeated edits while a save is pending](learning/forms.md#what-if-someone-changes-a-task-twice) and
[loading and reconnecting](learning/tasks.md#responsive-task-pages) with the task list. Compare the
reference apps one behavior at a time. Compare
[nested boundaries and skeletons](learning/tasks.md#what-should-appear-first) on task details. Try
`loading.tsx` on a route where an early HTTP 200 is appropriate. Keep durable offline editing
optional.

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

### Optional Astryx comparison

After the two unstyled variants have equivalent behavior, consider one disposable comparison before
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
