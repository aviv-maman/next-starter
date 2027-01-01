# Architecture

## Application boundary

Use one full-stack Next.js App Router application running on Node.js. Keep the UI, server-side
application logic and authentication in one deployment. Connect to PostgreSQL from server code. This
keeps the starter easy to run locally and self-host without a second API service.

For example, an account settings page can read the signed-in user's profile directly on the server.
When saving changes, check permissions again and use the verified session to identify the account.

- Use [Server Components](https://nextjs.org/docs/app/getting-started/server-and-client-components)
  for server-rendered reads. Put interactive behavior in Client Components where needed.
- Put [`"use client"`](https://nextjs.org/docs/app/api-reference/directives/use-client) at the entry
  point. [Providers](../src/app/providers.tsx) can compose the interactive accessibility provider on
  the server. [RetryPanel](../src/app/retry-panel.tsx) uses hooks, but both error pages already
  import it inside the client boundary.
- Use [server-side authorization](https://nextjs.org/docs/app/guides/authentication) near the data
  being accessed. Keep database connections and private configuration behind `server-only`.
- Use [Route Handlers](https://nextjs.org/docs/app/guides/backend-for-frontend) for HTTP endpoints
  such as the Better Auth integration. Avoid internal HTTP requests for ordinary server-side reads.

### Loading the account page

The [account page](../src/app/[locale]/account/page.tsx) verifies the session before rendering
protected sections. [Sign-in methods](../src/app/[locale]/account/sign-in-methods.tsx) and
[other sessions](../src/app/[locale]/account/other-sessions.tsx) are sibling Server Components. Each
starts its own read, so
[a slow provider lookup can overlap the session query](https://nextjs.org/docs/app/getting-started/fetching-data#parallel-data-fetching).
A stale session skips the active-session list. If social providers are configured, the account still
needs the linked identities to offer reauthentication. Email-only deployments skip the provider
lookup. Each section handles its own lookup failure and profile editing remains available.

Keep redirects and access checks ahead of any
[loading fallback](https://nextjs.org/docs/app/api-reference/file-conventions/loading#status-codes).
Rendering one can commit HTTP 200 before a redirect or 404. The account sections currently load in
parallel and appear together. The
[streaming experiment](learning/tasks.md#when-can-i-edit-my-profile) shows how to reveal the profile
earlier and why native forms need a separate check with JavaScript disabled.

## Language and navigation

Page URLs start with a language, such as `/en/account` or `/he/account`. The server sets the
document direction to left-to-right for English and right-to-left for Hebrew. The URL wins. On
unprefixed visits, [Proxy](../src/proxy.ts) checks the one-year `NEXT_LOCALE` cookie, then the
browser's preferred languages and finally English. A shared link can update this browser preference.
See [which language wins](learning/preferences.md#which-language-wins).

Define the supported languages, their native names, default language and text directions in
[locales.ts](../src/i18n/locales.ts). Register each page in [routing.ts](../src/i18n/routing.ts) and
use the [typed navigation helpers](../src/i18n/navigation.ts) for links and browser navigation. Keep
route names the same across languages. Use `getPathname` for native form destinations and OAuth
return pages. Keep API paths, provider callbacks and public files outside language routing.

The [language switcher](../src/i18n/language-switcher.tsx) uses `getPathname` for each language
prefix and Next.js's `usePathname` for the concrete path. The next-intl hook returns a template such
as `/admin/[userId]`. Keeping the actual path preserves IDs and works for localized 404s. Revisit
this choice if route names are translated. The link preserves repeated query parameters and adds the
[fragment](learning/react-state-and-sessions.md#does-saving-a-language-on-the-server-change-the-choice-of-hook)
after hydration.

Use a native link here so Proxy updates the preference on a document request. In next-intl 4.17.5, a
locale-changing `Link` writes the cookie before calling `onClick`, even when the handler cancels
navigation. [`useLinkStatus`](https://nextjs.org/docs/app/api-reference/functions/use-link-status)
can report pending navigation inside our next-intl `Link` because it wraps Next.js `Link`. A native
anchor leaves loading feedback to the browser.

Switching languages starts fresh forms and clears codes, confirmations and unsaved edits. Errors in
the URL appear in the new language. [Unsaved changes](learning/forms.md#protecting-unsaved-changes)
are a separate follow-up.

Keep [`alternateLinks: true`](https://next-intl.dev/docs/routing/configuration#alternate-links)
while each page has an equivalent in every supported language. With multiple locales, next-intl
advertises those URLs to search engines through the HTTP `Link` header using `hreflang`. This is
independent of language selection. Proxy builds these links before the page checks access or returns
a 404, so their presence says nothing about whether a URL is public or indexable. Revisit this
setting if translations are published separately or a CMS assigns different slugs. See the
[sitemap exercise](learning/tasks.md#which-pages-belong-in-a-sitemap).

Register each locale in `MESSAGE_LOADERS` in the [request configuration](../src/i18n/request.ts).
Use literal import paths so the build includes only the intended message files. Each loader reads
`messages/{locale}-shared.json` and `messages/{locale}.json` in parallel after locale validation.
Keep their top-level namespaces distinct. The English files define the message keys and arguments
for TypeScript. Keep one level of keys inside each namespace. Hebrew requests load English in
parallel on the server and fill missing keys before formatting. This preserves variables, rich text
and accessible labels. The [catalog tests](../tests/messages.test.ts) check the raw files first so
fallbacks cannot hide an incomplete translation. `npm run test:unit` runs these tests under plain
Node.js because the `react-server` entry point of next-intl expects a Next.js runtime.

The server and browser use the [same error handlers](../src/i18n/error-handling.ts). Once English
fallbacks are applied, next-intl warns about unresolved messages and logs other failures as errors.
Diagnostics contain only the locale and error code. A failed translation displays the plain
`Errors.failed` label without calling the translator again. The server checks the merged catalog
before passing recovery labels to the client. The global error page can run without the layout, so
it [checks the shared catalog directly](../src/i18n/error-messages.ts). Each missing, blank or
formatted recovery label falls back to its English equivalent. Keep both labels plain text.
Switching to English cannot supply a missing argument. Keep translator calls typed because omitting
the entire values argument can leave a literal placeholder without triggering the error handler.

Pages get the locale from
[`next/root-params`](https://nextjs.org/docs/app/api-reference/functions/next-root-params). Server
Actions and Route Handlers cannot read root parameters. Forms submit the current locale as a hidden
field. Actions validate it against the supported languages.

The email code form sends the current page language in `X-Auth-Locale` because `/api/auth` has no
locale prefix. The server accepts only [supported locales](../src/i18n/locales.ts) and falls back to
English for missing or invalid values. It captures the locale before scheduling delivery. The header
controls wording only. [Security alerts](04-authentication.md#security-notifications) use the
recipient's saved preference independently of the request.

Use `format.dateTime(date, "utcTimestamp")` to display account and security timestamps in UTC across
pages and email. Define shared formats in the request configuration.
[global.d.ts](../src/i18n/global.d.ts) gives next-intl the types for locales, messages and format
names.

The [root layout](../src/app/[locale]/layout.tsx) renders
[NextIntlClientProvider](https://next-intl.dev/docs/usage/configuration#nextintlclientprovider) on
the server. Pass only the
[messages needed by Client Components](https://next-intl.dev/docs/environments/server-client-components#option-3-providing-individual-messages)
to this provider. The accessibility menu uses `Accessibility` and the page error boundary uses
`Errors`. Keep other page translations on the server. The nested
[IntlErrorProvider](../src/i18n/intl-error-provider.tsx) reuses these messages and the existing
formats. It sets the locale explicitly and creates the
[callbacks](https://next-intl.dev/docs/usage/configuration#error-handling) in the client module
because React cannot serialize them as props.

When the server knows which operation a form offers, pass
[translated labels](https://next-intl.dev/docs/environments/server-client-components) as props. The
[email code form](../src/features/auth/email-otp-form.tsx) receives its request and confirmation
labels for that operation. Calling the translator on the server preserves message formatting and
fallback handling. Reading a string directly from the catalog bypasses both.

For sentences containing markup, let the translation control word order and punctuation.
[SessionTimes](../src/features/auth/session-times.tsx) uses
[`t.rich()`](https://next-intl.dev/docs/usage/translations#rich-text) to render both UTC timestamps
as `<time>` elements. The account page passes the rendered legend to the interactive session form.
The admin page reuses the same component.

Keep translated default titles and the child page title template in the root layout. Account,
activity and admin pages set
[`robots: { index: false }`](https://nextjs.org/docs/app/api-reference/functions/generate-metadata#robots)
in their own metadata. This asks crawlers that receive those pages to omit them from search results.
Server-side access checks still apply. The public home page has no indexing restriction.

The [global 404](../src/app/global-not-found.tsx) uses Next.js's experimental
[`globalNotFound`](https://nextjs.org/docs/app/api-reference/file-conventions/not-found#global-not-foundjs-experimental)
because the root layout lives under a dynamic segment. Unmatched URLs have no route parameters.
Proxy forwards the validated URL language in the `x-url-locale` request header so the global 404 can
render the layout and [missing page](../src/app/[locale]/not-found.tsx) in that language, even for
missing files and with JavaScript disabled. The [page error](../src/app/[locale]/error.tsx) uses the
layout's translations. Keep diagnostics out of both
[error boundaries](https://nextjs.org/docs/app/api-reference/file-conventions/error).

For the admin directory and user details, the page and
[`generateMetadata`](https://nextjs.org/docs/app/api-reference/functions/generate-metadata) call the
same [admin lookup](../src/features/admin/users.ts). Both call paths can reach `notFound()`, which
keeps the localized 404 title after JavaScript loads.

[React `cache`](https://react.dev/reference/react/cache) shares the result during a render when the
arguments match. User details use a string ID. The directory uses the `searchParams` object, which
React compares by identity. On Next.js 16.5.3, the production build shared the directory lookup. In
development, Next.js can supply two distinct objects for the same query and run the lookup twice.

After upgrading Next.js, check both 404 behaviors independently.

- **Without JavaScript**, sign in as an administrator, disable JavaScript and open a nonexistent
  user such as `/en/admin/missing`. Check for HTTP 404, the localized title, heading and home link.
  On Next.js 16.5.3 this screen stays blank, while `/en/missing` works. See
  [Next.js issue #99287](https://github.com/vercel/next.js/issues/99287).
- **With JavaScript**, try removing the admin lookups from both `generateMetadata` functions in a
  local copy. Run the [admin tests](../tests/auth/admin.test.ts). If the correct titles survive
  hydration and navigation and only the pages need the lookups, remove the two `cache()` wrappers
  too. Keep the page access checks and regression tests.

The [global error page](../src/app/global-error.tsx) replaces the root layout. It reads the URL
prefix with Next.js's `usePathname` and falls back to the default locale if the prefix is missing or
unsupported. Register each locale's small shared message file in `ERROR_MESSAGES` with a static
import so the title, heading and retry button work even if the translation provider fails.

## Accessible pages

Prefer native controls with visible names and one page heading. Give each page a single
`<main id="main" tabIndex={-1}>` so the skip link moves keyboard focus past the header. Use
[ARIA](https://www.w3.org/WAI/ARIA/apg/practices/read-me-first/) when native semantics need
additional information.

Keep `tabIndex={0}` on the skip link and the missing page's home link while WebKit skips them
without it. Recheck in Safari with both keyboard navigation settings. Test focus after navigation
and retry.

After a retry, [RetryPanel](../src/app/retry-panel.tsx) waits 100 ms before focusing the recovered
main heading. It moves focus only if the page is visible, the URL is unchanged apart from losing the
skip link's `#main` fragment, focus remains on the document and there is no new
[route announcement](https://nextjs.org/docs/architecture/accessibility). This is a best-effort
fallback. A later alert can still cause a second spoken announcement. Recheck the announcer's shadow
DOM and timing when upgrading Next.js.

Use native forms for submissions. When a form needs pending state and error feedback, use
[useActionState](https://react.dev/reference/react/useActionState) with the form action. Keep
ordinary controls such as retry buttons as buttons. Verify labels, associated errors, first invalid
field focus and [accessible feedback](https://www.w3.org/WAI/tutorials/forms/notifications/).

## Accessibility preferences

The [menu](../src/features/accessibility/accessibility-menu.tsx) uses a native
[`<details>`](https://developer.mozilla.org/en-US/docs/Web/HTML/Reference/Elements/details) in the
header. It opens in the page flow and is available before sign-in. The
[provider](../src/features/accessibility/accessibility-provider.tsx) owns the current choices in
React state. Any control inside [Providers](../src/app/providers.tsx) can use
[`useAccessibility()`](../src/features/accessibility/accessibility-context.ts) to read and update
them. Keep the skip link first when moving or replacing the menu.

Visitors can choose 100%, 125%, 150% or 200% text, high contrast, grayscale, highlighted links, a
system sans-serif font, extra text spacing, reduced motion and a larger cursor. Keep the default UI
usable without opening the menu. See the
[W3C personalization guidance](https://www.w3.org/WAI/WCAG2/supplemental/patterns/o8p04-interface/)
and [Fluid UI Options](https://docs.fluidproject.org/infusion/development/UserInterfaceOptionsAPI).

The [preference styles](../src/features/accessibility/preferences.css) respond to browser settings
even after a reset. Text sizes scale from the browser's default. Either the visitor or the system
can request reduced motion. A request for more contrast strengthens borders, links and focus
indicators. In forced colors, preserve the browser's palette and skip the grayscale filter. Offer
the large cursor only on devices with a precise pointer and keep a native fallback.

For JavaScript behavior, read the live values from `useAccessibility()`. The provider shares one
[subscription per media query](../src/hooks/use-media-query.ts) across consumers. The `preferences`
field holds the visitor's own choices. System changes leave those choices intact.

- Use `shouldReduceMotion` to skip optional animation on request from the visitor or device. It
  starts as `true` during server rendering and hydration.
- Use `shouldIncreaseContrast` to strengthen details when the browser requests more contrast or the
  site's high contrast setting applies.
- When `forcedColorsActive` is true, preserve the device palette over the site's high contrast
  colors.
- Use `hasFinePointer` to check whether any precise pointer is available. Touch may also be
  available.

The [root layout](../src/app/[locale]/layout.tsx) reads the `accessibility` cookie and renders
matching `data-a11y-*` attributes on `<html>` before JavaScript runs. The
[parser](../src/features/accessibility/preferences.ts) accepts known sizes and options only. The
server and browser decode cookie values once and ignore malformed escapes. The provider enables the
controls after hydration and keeps newer edits in effect if a delayed refresh returns older
settings.

If the browser refuses a save or reset, the change stays in the current tab and may be lost on
reload. After confirming a save, the provider uses
[`BroadcastChannel`](https://developer.mozilla.org/en-US/docs/Web/API/Broadcast_Channel_API) where
available to announce the saved display settings. Other tabs read the cookie and recheck it once if
the announcement arrived first or another tab saved a different value. The cookie determines which
change wins. If both reads return the old value, the tab may show the previous settings until the
next sync or reload.

The cookie lasts one year from the latest change. It contains only display settings and applies
across sign-ins in the same browser profile. Reset removes the cookie. The standalone global error
page remains independent of the root layout and its providers.

## Organization

Use a single Next.js application. Keep route-specific code
[beside its route](https://nextjs.org/docs/app/getting-started/project-structure). Extract reusable
business logic into features. Create directories only when needed.

Use `src/app` for routes, `src/i18n` and `messages` for translations and `src/env.ts` for
validation. Keep feature-specific code in `src/features` and shared React hooks in `src/hooks`. Use
`src/components` for shared UI and `src/lib` for other shared code. Keep database access in `src/db`
and SQL migrations in `drizzle/`.

## Deployment

Plan for [self-hosting](https://nextjs.org/docs/app/guides/self-hosting) with a separate PostgreSQL
service. One application deployment can run alongside the database on the same machine. Measure real
workloads, including database queries and connection usage, before adding workers, caches or
additional services. A future separate-backend starter is outside this version.
