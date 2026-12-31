# Architecture

## Application boundary

Use one full-stack Next.js App Router application running on Node.js. Keep the UI, server-side
application logic and authentication in one deployment. Connect to PostgreSQL from server code. This
keeps the starter easy to run locally and self-host without a second API service.

For example, an account settings page can read the signed-in user's profile directly on the server.
When saving changes, check permissions again and use the verified session to identify the account.

- Use [Server Components](https://nextjs.org/docs/app/getting-started/server-and-client-components)
  for server-rendered reads. Put interactive behavior in Client Components where needed.
- Use [server-side authorization](https://nextjs.org/docs/app/guides/authentication) near the data
  being accessed. Keep database connections and private configuration behind `server-only`.
- Use [Route Handlers](https://nextjs.org/docs/app/guides/backend-for-frontend) for HTTP endpoints
  such as the Better Auth integration. Avoid internal HTTP requests for ordinary server-side reads.

The [root layout](../src/app/layout.tsx) renders
[NextIntlClientProvider](https://next-intl.dev/docs/usage/configuration#nextintlclientprovider) on
the server. Pass only the
[messages needed by Client Components](https://next-intl.dev/docs/environments/server-client-components#option-3-providing-individual-messages)
to this provider. The accessibility menu uses `Accessibility` and the page error boundary uses
`Errors`. Keep other page translations on the server.

Keep translated default titles and the child page title template in the root layout. The
[missing page](../src/app/not-found.tsx) links home. The [page error](../src/app/error.tsx) uses the
layout's translations. The [global error](../src/app/global-error.tsx) supplies its own document and
English messages if the layout fails. Keep diagnostics out of both
[error boundaries](https://nextjs.org/docs/app/api-reference/file-conventions/error).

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

The [root layout](../src/app/layout.tsx) reads the `accessibility` cookie and renders matching
`data-a11y-*` attributes on `<html>` before JavaScript runs. The
[parser](../src/features/accessibility/preferences.ts) accepts known sizes and options only. The
server and browser decode cookie values once and ignore malformed escapes. The provider enables the
controls after hydration and keeps newer edits in effect if a delayed refresh returns older
settings.

If the browser refuses a save or reset, the change stays in the current tab and may be lost on
reload. After confirming a save, the provider uses
[`BroadcastChannel`](https://developer.mozilla.org/en-US/docs/Web/API/Broadcast_Channel_API) where
available to tell other tabs to read the cookie. The last saved change wins if two tabs update
preferences at once.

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
