# Learning with a to-do list

This is a [plan](../09-roadmap.md#to-do-example). The starter has no task routes yet. Start with one
private list per account. Keep the example unstyled and removable.

Work through one behavior at a time. Before coding, discuss the question, check the installed
versions against the linked references and decide which approach fits. After each review, link the
implementation and test, record why the choice won and explain what would change that decision. A
useful learning example can also demonstrate why an API was left out.

## Build a private list

### 1. Create and read a task

Follow a title from the [form](forms.md) through a
[Server Action](https://nextjs.org/docs/app/guides/forms) to a
[PostgreSQL insert](https://www.postgresql.org/docs/current/sql-insert.html) and back to the list.
Discuss controlled and uncontrolled fields, native and server validation, pending feedback and
preserving input after failure. Distinguish an empty list from a failed read.

Derive ownership from the [session](https://nextjs.org/docs/app/guides/authentication). Scope
[queries](https://orm.drizzle.team/docs/select) and writes to that owner. Try a second account and a
form left open across sign-out. Decide how
[foreign keys](https://www.postgresql.org/docs/current/ddl-constraints.html) handle tasks and
private drafts when the account is deleted.

### 2. Edit, complete and delete

Add a description and priority. Compare a simple submission with
[optimistic completion](https://react.dev/reference/react/useOptimistic). Request a specific
completion value so retrying the same change cannot toggle the task twice. Test rejection and
explain how [revalidation](https://nextjs.org/docs/app/api-reference/functions/revalidatePath) keeps
the list, detail page and counts consistent.

For [updates](https://orm.drizzle.team/docs/update) and
[deletes](https://www.postgresql.org/docs/current/sql-delete.html), try editing the same task in two
tabs. Match the owner, task and expected revision in the write. Preserve the newer version and offer
a way to compare unsaved text when an edit conflicts. Check keyboard focus after deletion. Review
[transaction isolation](https://www.postgresql.org/docs/current/transaction-iso.html).

### 3. Find tasks and set due dates

- Put search, filters, sort order and page in
  [URL search parameters](https://nextjs.org/docs/app/api-reference/file-conventions/page). Decide
  whether search text is appropriate for browser history and logs. Test Back, reload and
  [language switching](https://next-intl.dev/docs/routing/navigation).
- Use a deterministic [page order](https://www.postgresql.org/docs/current/queries-limit.html) with
  a unique tie-breaker. Compare offset and cursor pagination. Evaluate
  [indexes](https://orm.drizzle.team/docs/indexes-constraints) against the queries actually used.
- Compare a calendar due date with a timed deadline. Choose the
  [database type](https://www.postgresql.org/docs/current/datatype-datetime.html) accordingly. Test
  [date formatting](https://next-intl.dev/docs/usage/dates-times) across time zones and
  [plural counts](https://next-intl.dev/docs/usage/translations) in English and Hebrew.

### 4. Save private drafts

Start with explicit Save and Cancel. Then let someone resume a long description on another device.
Keep a private draft separate from the last committed task. Show saving, saved, failed and
conflicting states. Define what happens when someone types during a save, a late response arrives,
the account changes or a task is deleted. Never clear newer edits on an older acknowledgement.

Compare [browser storage](https://developer.mozilla.org/en-US/docs/Web/API/IndexedDB_API) with
server persistence. Use a [transaction](https://orm.drizzle.team/docs/transactions) when applying an
edit and retiring its draft must succeed together. Test recovery after a failed save and a
conflicting edit from another device.

### 5. Keep the editor usable

Try a delayed task summary with [Suspense](https://react.dev/reference/react/Suspense) and compare
it with [route loading UI](https://nextjs.org/docs/app/api-reference/file-conventions/loading). Fail
the summary while typing. Put the editor outside the summary's
[`catchError()` boundary](https://nextjs.org/docs/app/api-reference/functions/catchError). Check
that retry preserves typing and focus. Handle a rejected save in the form itself.

Across all steps, use the [existing suites](../05-delivery.md#verification). Include keyboard
operation, visible and announced feedback, mixed-direction text, reflow and representative
[axe checks](https://playwright.dev/docs/accessibility-testing). Repeat ownership and session
scenarios with both authentication variants.

## Practice preferences with tasks

Once the private list works, use these exercises during the
[framework review](../09-roadmap.md#framework-review). For each one, decide
[where to save the choice](preferences.md), test a reload and switch accounts. Keep task-specific
columns and settings removable with the example.

### What currency is this estimate in?

Give a task such as “Buy paint” an optional estimated cost. Start with USD, ILS and EUR. Store the
[exact amount](https://www.postgresql.org/docs/19/datatype-numeric.html) and its currency code
together on the task. Accept both or neither. Validate the supported code, range and fractional
digits on the server. Check zero, missing currency, excessive precision and a rejected edit.

1. Choose a default currency for new estimates in account preferences. If a signed-out example needs
   a default, use a browser cookie. Keep the private task list behind sign-in.
2. Enter USD 25.50 on a Hebrew page. Switch to English. Use
   [next-intl number formatting](https://next-intl.dev/docs/usage/numbers) with the task's currency.
   Check decimal separators, symbol placement, direction and the accessible label. The language
   changes the presentation. It cannot convert the amount.
3. Change the account default to ILS. Verify the existing USD estimate stays intact, a new task
   suggests ILS and an explicit choice of EUR survives a reload. Show totals grouped by currency.
   Combining currencies would require an explicit exchange rate and conversion policy.

### When would exchange rates need a subscription?

During Step 4 of the framework review, compare three ways to show an estimate in another currency.
Keep the user's preferred currency, the task's original amount and the exchange rate separate. Use
synthetic rates with a timestamp. For USD 10, change a sample USD-to-ILS rate from 3.50 to 3.60. The
preview changes from ILS 35 to ILS 36. The saved estimate remains USD 10.

| Who owns the current rate?   | How should the UI read it?                                                |
| ---------------------------- | ------------------------------------------------------------------------- |
| Server at render time        | Pass a dated quote as a prop. Refresh to get a new one.                   |
| A Client Component           | Store the latest result in React state. Pass it to the preview and total. |
| A shared store outside React | Use its React hook or [`useSyncExternalStore`][rates-store] to subscribe. |

An API request, polling timer or live connection can feed either React state or a store. The choice
depends on who holds the latest value. For a store, follow the
[media query hook](../../src/hooks/use-media-query.ts). Read a stable snapshot synchronously,
subscribe to changes and unsubscribe on cleanup. Keep network requests outside `getSnapshot`. For
server rendering, use the same initial snapshot on the server and during hydration. Two readers can
import the same store. [Context](react-state-and-sessions.md#why-use-context-with-an-external-store)
helps if two independent previews need different store instances.

Check that the preview and total agree after a rate change, switching currency ignores late results
for the old pair and leaving the page releases subscriptions. Show when a quote was last updated. If
it becomes unavailable, keep the original amount visible.

[rates-store]: https://react.dev/reference/react/useSyncExternalStore

### Which other choices should follow me?

- **Calendar.** Suggest the
  [browser time zone](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Intl/DateTimeFormat/resolvedOptions)
  and save an explicit IANA zone such as `Asia/Jerusalem` for reminders. Simulate travel and a
  daylight saving change. Keep date-only deadlines on their chosen calendar day. Compare locale
  defaults with saved date format and first-day-of-week overrides. Keep security timestamps in UTC.
- **Units.** Show an errand's distance in kilometres or miles. Store the original quantity and unit.
  Convert for display and check that changing units repeatedly avoids rounding drift.
- **Notifications.** Save task reminder choices on the account. Check the recipient's language, time
  zone and latest opt-out at delivery, even with the browser closed. Keep mandatory security
  messages separate from optional task reminders.
- **Layout.** Try a collapsible sidebar and selectable table columns. Compare local storage with a
  cookie on first paint, then try an account-saved view in another browser. Verify reset,
  unavailable storage, keyboard focus and narrow layouts.
- **Navigation and editing.** Share a filtered, paginated URL and a link to a task tab. Compare a
  temporary tab and a confirmation dialog held in React state. Restore a draft after reload and
  verify that a second account cannot see it or reuse a pending confirmation.

## Breadcrumbs and navigation feedback

Start with a real hierarchy. Compare the existing `/en/account/activity` with a possible task detail
page at `/en/tasks/42`. Someone opening a bookmark should see the same parents as someone arriving
from search. Decide which parents are useful destinations. A filter or a page number can belong in a
separate link back to results.

### Who decides which pages belong in the trail?

The page knows what the visitor can see. The design system controls how those choices appear.
Compare these approaches against the same bookmark, a language switch and an in-app navigation.

1. **Page or feature supplies the trail.** Start here for task details. Use
   [translated labels](https://next-intl.dev/docs/usage/translations) for fixed destinations. After
   checking access, reuse the task title the page already loaded. A trail such as **Home → Tasks →
   Buy groceries** can render on the first response without another lookup. If the task lives in a
   project, its real parent may be absent from the URL. Use the authorized project data to decide
   whether to include it. Check missing tasks and changes of account.
2. **A shared layout derives the trail.** Useful when many pages map directly to the same route
   hierarchy. Map known segments to translated labels and typed destinations. Check how much special
   handling dynamic names require before adopting this across the app.
3. **A server-rendered [parallel route][slots] supplies a shared header.** Consider an
   `@breadcrumbs` slot if the header must live above the page and needs page-specific server data.
   Compare the extra route files and data access with rendering the trail in the page. Check
   unmatched routes, `default.tsx`, reloads and navigation away from a detail page. A slot can
   retain its previous content during client navigation.

[slots]: https://nextjs.org/docs/app/api-reference/file-conventions/parallel-routes

### What do the segment hooks tell us?

For the shared layout approach, try both hooks in a Client Component rendered by the `[locale]`
layout on `/en/account/activity`.

- [`useSelectedLayoutSegment()`][segment] reads the immediate child, `"account"`. Use it to identify
  the active top-level section.
- [`useSelectedLayoutSegments()`][segments] reads the active children, `["account", "activity"]`.
  Consider it for a shared trail when the segments reliably describe the hierarchy.

[segment]: https://nextjs.org/docs/app/api-reference/functions/use-selected-layout-segment
[segments]: https://nextjs.org/docs/app/api-reference/functions/use-selected-layout-segments

Move the same component into a layout under `account`. The results become `"activity"` and
`["activity"]`. Compare with a dynamic task ID, route groups and a catch-all route. Groups can
appear in the array and a catch-all can occupy a single entry containing slashes. The hooks provide
routing information. The app still chooses the readable labels and valid links.

### What changes with a component library?

- **Unstyled starter.** Use native markup and the [locale-aware Link](../../src/i18n/navigation.ts).
  Keep the trail on the server when the page already knows its contents.
- **If Astryx is adopted.** Evaluate [Breadcrumbs](https://astryx.atmeta.com/components/Breadcrumbs)
  and [BreadcrumbItem][item] with the same labels and destinations. Set `isCurrent` on the last
  item. Check which semantics, separator direction and translations the installed version already
  supplies.
- **Link integration.** Compare an item's `as` prop with a shared
  [LinkProvider](https://astryx.atmeta.com/components/LinkProvider) if several components need it.
  The current item API accepts a string `href`. One option is to resolve typed destinations with
  [`getPathname`](https://next-intl.dev/docs/routing/navigation) on the server and give the
  localized URLs to a regular anchor or Next.js Link. If the link component itself localizes routes,
  let it add the locale once. Check a dynamic destination in both languages, opening in a new tab
  and a direct visit. Inspect each ancestor for a single anchor with the correct URL.

[item]: https://github.com/meta/astryx/blob/main/packages/core/src/Breadcrumbs/BreadcrumbItem.tsx

Keep data loading and access checks on the server even when the library uses Client Components.
Choose the simplest working composition after testing it. Avoid a shared wrapper until both variants
have demonstrated which behavior they share.

### What should keyboard and screen reader users encounter?

Follow the [WAI breadcrumb pattern](https://www.w3.org/WAI/ARIA/apg/patterns/breadcrumb/) and
[example](https://www.w3.org/WAI/ARIA/apg/patterns/breadcrumb/examples/breadcrumb/). Use a `nav`
with a localized accessible name and an ordered list. Link the ancestors. Prefer plain text for the
current page. If it is a link, add `aria-current="page"`. Keep decorative separators out of screen
reader announcements. Preserve the same logical order in both languages, check that directional
separators mirror exactly once and isolate mixed-direction titles with
[`<bdi>`](https://developer.mozilla.org/en-US/docs/Web/HTML/Reference/Elements/bdi). Check Tab
order, long titles, enlarged text and direct visits with JavaScript disabled.

### What if following a link feels slow?

Compare
[prefetching and loading UI](https://nextjs.org/docs/app/getting-started/linking-and-navigating)
with [`useLinkStatus()`](https://nextjs.org/docs/app/api-reference/functions/use-link-status) inside
a child of the clicked link. Try a slow task detail page in a production build. A prefetched
destination may skip the pending state. The hook tracks the wait until history updates, so content
may still be streaming afterwards. Keep prefetching when it helps. If feedback is useful, reserve
space to prevent layout shifts and respect reduced motion.

Compare this with
[`useReportWebVitals()`](https://nextjs.org/docs/app/api-reference/functions/use-report-web-vitals).
Observe loading (LCP), interaction latency (INP) and visual stability (CLS) locally. Try a
navigation hint that shifts the trail and one that reserves space. These measures describe page
experience. Use a separate timing measurement for the duration of one specific navigation. Follow
the [monitoring plan](../09-roadmap.md#observability-and-error-recovery) before collecting any
visitor data.

## Responsive task pages

Use the [Next.js 16.3 release](https://nextjs.org/blog/next-16-3) as a reading list. The starter
already uses [root parameters](../../src/i18n/request.ts) for language selection, the
[Rust React Compiler](../../next.config.ts) and [TypeScript 7](../../package.json). Check the
installed guides before trying configuration from an older article.

Study the demos from [Building App-like Experiences][apps] alongside their source and Playwright
tests. Reproduce one interaction with the existing tools before deciding whether to adopt it.

| Demo source                                                  | Exercise                                                                                                                                                              |
| ------------------------------------------------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| [Flow](https://github.com/aurorascharff/next16-calendar)     | Follow the provider around the streamed calendar. Try [two quick edits](forms.md#what-if-someone-changes-a-task-twice) from the list and check the count.             |
| [Drop](https://github.com/aurorascharff/next16-social-media) | Delay a post and its replies independently. Apply the same reveal order to task details and history.                                                                  |
| [Next Beats](https://github.com/nextjs/next-beats)           | Follow playback across navigation. Decide when a task draft should survive navigation and when an account switch must clear it. Try rolling back a rejected favorite. |
| [Huddle](https://github.com/aurorascharff/next16-team-chat)  | Compare the SWR and TanStack Query versions for live updates. What should happen to an unsaved task when another tab edits it?                                        |

[apps]: https://nextjs.org/blog/building-app-like-experiences-with-nextjs-16-3

### When can I edit my profile?

Compare the [account page](../01-architecture.md#loading-the-account-page) with the task editor.
**Parallel fetching** lets two reads overlap. **Streaming** lets the browser show useful parts of
the page while a read is pending. On a slow server, can someone edit their name while the server
looks up other sessions?

In a disposable production build with Next.js 16.5.3 and React 19.3.1, sign in with a simulated
provider and keep a second session open. In PostgreSQL 19, delay authentication by 200 ms, linked
providers by 400 ms and other sessions by 1,200 ms. Measure when each section first appears. These
example Chromium timings are milliseconds from a direct visit. Compare reveal order rather than
setting fixed test deadlines.

| Rendering strategy                      | Profile | Sign-in methods | Other sessions |
| --------------------------------------- | ------: | --------------: | -------------: |
| Parallel reads without a fallback       |   1,471 |           1,471 |          1,471 |
| Separate boundaries after access checks |     230 |             638 |          1,440 |
| One boundary around both sections       |     229 |           1,438 |          1,438 |
| Route-level `loading.tsx`               |   1,434 |           1,434 |          1,434 |

Reverse the two section delays. Separate
[Suspense boundaries](https://react.dev/reference/react/Suspense) let the faster section appear
first in either order. A shared boundary waits for both. The
[route fallback](https://nextjs.org/docs/app/api-reference/file-conventions/loading) appeared after
18 ms, but the profile still waited for the slowest read.

Two checks changed the design.

- **HTTP status.** With a route fallback above the access checks, a signed-out account visit and an
  admin visit without permission both returned 200. The original routes returned 307 and 404. Once
  [streaming starts](https://nextjs.org/docs/app/api-reference/file-conventions/loading#status-codes),
  a later redirect or missing-page message cannot change the status already sent.
- **Native forms.** With JavaScript disabled, Chromium kept showing the loading messages after the
  response finished. Both section strategies hid the session controls. The route fallback also hid
  the profile. Check visible controls and submit the forms. Searching the response for form markup
  alone would miss this regression.

### How do I check the loading experience?

One prototype returned complete HTML for document requests and allowed separate boundaries on in-app
navigation. It used
[`Sec-Fetch-Dest`](https://developer.mozilla.org/en-US/docs/Web/HTTP/Reference/Headers/Sec-Fetch-Dest)
equal to `empty` as a hint. Many kinds of fetches share that value. It cannot establish that a
request is a Next.js navigation, that JavaScript works or that a visitor has access. This remains an
experiment. Direct visits still wait for all reads. Compare framework options in
[Step 3B](../09-roadmap.md#3b-streaming-and-loading-feedback) before adopting any request branching.

1. **Compare entry points.** Open the URL, reload and follow a link from home. With the prototype,
   Chromium and WebKit revealed the profile early during navigation. Firefox sometimes revealed
   everything together, even with compression off. Recheck
   [streaming](https://nextjs.org/docs/app/guides/streaming) behind the deployment proxy. Record
   first useful content separately from response completion.
2. **Exercise the controls.** Type in the profile while waiting. The draft and focus survived in all
   three engines. With JavaScript disabled, all three showed the controls. Chromium also saved the
   name and signed out other sessions with a native POST followed by a 303 redirect. Repeat the
   [session tests](../../tests/auth/sessions.test.ts) with slow reads and delayed scripts.
3. **Check movement.** A short placeholder let the current-session heading move 147 pixels in
   Chromium. Reserving space reduced the movement to 18 pixels at 1,280 pixels wide and 54 at 320.
   Repeat with long translations, enlarged text and different session counts. A heading's movement
   in pixels and the page's [CLS](#what-if-following-a-link-feels-slow) measure different things.
4. **Check feedback.** Run axe while loading and after completion. Both states passed in Chromium.
   Manually check that keyboard users can keep working and a screen reader announces meaningful
   changes without repeating them. Distinguish a slow read from an empty list and a failed read.

### What should appear first?

Apply the [Instant Navigations](https://nextjs.org/blog/next-16-3-instant-navigations) questions to
a private task page. Decide separately what must finish first, what can stream and what can be
reused.

- **Wait** for the session and owner-scoped lookup before streaming if the response must redirect or
  return HTTP 404. Check the status on a direct visit and the visible result on navigation.
- **Stream** optional content. After access is confirmed, start independent reads together. Compare
  sibling and [nested Suspense boundaries](https://react.dev/reference/react/Suspense). Let history
  finish first but reveal it below the description only when the description appears. Then reverse
  the delays. Check layout shifts, focus and [local retry](#5-keep-the-editor-usable).
- **Reuse** a repeated lookup during one render with
  [React `cache`](https://react.dev/reference/react/cache). For a public template, discuss how long
  a result could safely be shared across requests and how publishing a change would invalidate it.
  Follow the [server read rules](../02-technology-stack.md#server-reads-and-writes).

Compare a short localized loading message with a skeleton that reserves room for the task title and
history. Keep decorative shapes hidden from assistive technology and respect reduced motion. Try
[`loading.tsx`](https://nextjs.org/docs/app/api-reference/file-conventions/loading) where the route
can safely start with HTTP 200. Compare what appears while
[following a link](#what-if-following-a-link-feels-slow), waiting for a section and
[saving a form](forms.md). Each wait ends at a different point.

### Partial Prefetching and script nonces

In Next.js 16.5.3, [`partialPrefetching`][partial] is a stable, top-level option. It lets links to
different tasks reuse the common parts of the destination route before a click. It requires
[`cacheComponents`][cache], which enables Partial Prerendering. That prepares part of the initial
HTML ahead of the request. Prefetching concerns what the browser fetches early. Prerendering
concerns when the server produces HTML.

The [Content Security Policy (CSP)](../07-security.md#script-restrictions) explains why timing
matters. On the first visit, [Proxy](../../src/proxy.ts) creates a fresh random value, called a
nonce. Next.js puts it on the initial scripts. The browser checks those scripts against the nonce in
the response header. Reload and both values must change together. A script written into a static
HTML shell at build time cannot know either request's nonce. The browser can block that script,
leaving visible HTML without working React controls.

For example, suppose the first response allows `'nonce-A'` in `script-src`. Its initial scripts
carry `nonce="A"`. On reload the policy and scripts both use B. A and B stand for unpredictable
values. This protects against injected scripts that lack the matching value. Never reuse a nonce
across responses or allow arbitrary inline scripts to make a static shell work.

Keep both options off under the [documented CSP constraint][csp]. Dynamic rendering still allows
streaming and [ordinary link prefetching](https://nextjs.org/docs/app/guides/prefetching). The same
applies to React `cache()`, nested Suspense, `loading.tsx`, `useLinkStatus`,
[`catchError()`](#5-keep-the-editor-usable) and [optimistic forms](forms.md). We can evaluate
[offline retries](#what-happens-when-the-connection-drops) and
[view transitions](#motion-and-navigation) independently of these two options.

Recheck before the next major upgrade because Next.js plans to enable both options by default.
Verify two direct loads, a 404 and a client navigation in a production build. Extend the
[HTTP](../../tests/e2e/headers.http.ts) and [browser](../../tests/e2e/csp.spec.ts) checks to cover
interactive controls. Preserve fresh nonces and enforcement throughout.

In a separate architecture review, compare request-time rendering with a prerendered public page
under a [hash-based CSP](https://developer.mozilla.org/en-US/docs/Web/HTTP/Guides/CSP#hashes).
Evaluate [experimental Subresource Integrity][sri] for external scripts. It checks downloaded files
against build-time hashes. Check separately how the policy authorizes inline scripts, including any
that change as content streams. Require working controls and equivalent protection before
considering a change.

For a separate [instant navigation exercise][instant], use a disposable example with public data. In
that example only, set `cacheComponents: true` and `partialPrefetching: true` at the top level of
`next.config.ts`. Keep both options off in the starter. Compare multiple links to one route with
default prefetching, `prefetch={true}` and `prefetch={false}`. Count requests and compare payloads.
Use Instant Insights and the Navigation Inspector to see which content waits for the server.
Evaluate `instant()` from `@next/playwright` to assert which heading and fallback appear before
fresh data arrives. Measure elapsed time [separately](#what-if-following-a-link-feels-slow).

Compare the rendering stages introduced in [Next.js 16.4](https://nextjs.org/blog/next-16-4) and
refined in [16.5](https://nextjs.org/blog/next-16-5). Both functions below come from `next/cache`
and require Cache Components. Place the deferred work inside Suspense.

- Try [`await prefetch()`](https://nextjs.org/docs/app/api-reference/functions/prefetch) before
  reading a description. Check that it waits for a per-link prefetch or navigation.
- Try [`await navigation()`](https://nextjs.org/docs/app/api-reference/functions/navigation) before
  reading history. Compare ordinary links with a single likely next destination using
  `prefetch="navigation"`. That link can request cached history early. Count database calls for a
  list of links and verify which work still runs only on navigation.
- On public templates, use [`ensureStatic`][static] to enforce static output for the shell, prefetch
  or whole navigation. Add a request-time read and observe which build checks fail.
- If public templates need a [remote cache][remote], compare an unrelated deployment with a change
  to a cached function's dependencies. Check expiration and invalidation in both cases.

[static]:
  https://nextjs.org/docs/app/api-reference/file-conventions/route-segment-config/ensureStatic
[remote]: https://nextjs.org/docs/app/api-reference/directives/use-cache-remote

During that exercise, evaluate these [optional skills](../skills.md#restore) in the disposable
example. Keep the starter's rendering configuration unchanged until the CSP review is complete.

- [`next-cache-components-adoption`][adopt] — Compare migrating one feature at a time with migrating
  all routes together. Inspect the initial HTML and script policy after each change.
- [`next-partial-prefetching-adoption`][prefetch] — Check whether links to different tasks reuse one
  loading shell and when each task's data arrives.
- [`next-cache-components-optimizer`][optimize] — Write a failing `instant()` check for what should
  appear immediately, then verify the change on both direct visits and link clicks.

[adopt]: https://www.skills.sh/vercel/next.js/next-cache-components-adoption
[prefetch]: https://www.skills.sh/vercel/next.js/next-partial-prefetching-adoption
[optimize]: https://www.skills.sh/vercel/next.js/next-cache-components-optimizer
[partial]: https://nextjs.org/docs/app/api-reference/config/next-config-js/partialPrefetching
[cache]: https://nextjs.org/docs/app/api-reference/config/next-config-js/cacheComponents
[csp]:
  https://nextjs.org/docs/app/guides/content-security-policy#static-vs-dynamic-rendering-with-csp
[sri]: https://nextjs.org/docs/app/guides/content-security-policy#subresource-integrity-experimental
[instant]: https://nextjs.org/docs/app/guides/instant-navigation

### What happens when the connection drops?

Try
[`experimental.useOffline`](https://nextjs.org/docs/app/api-reference/config/next-config-js/useOffline)
in a disposable build. It works without Cache Components. Follow the
[connectivity guide](https://nextjs.org/docs/app/guides/offline-support) for a prefetched route with
`loading.tsx` and a pending Server Action. Use
[`useOffline()`](https://nextjs.org/docs/app/api-reference/functions/use-offline) to distinguish
reconnecting from a slow save. Announce the localized status, keep the input and preserve focus.

1. Disconnect before submitting. Reconnect and check the framework retries without a second click.
2. Let PostgreSQL commit a new task, then lose the response. Retry the same operation and verify
   exactly one row. Compare an owner-scoped request ID enforced by a unique constraint with
   submitting two deliberately identical tasks. Both intentional submissions should survive.
3. Change accounts before reconnection. Verify the pending action cannot write under the new
   identity. Review other Server Actions, including account and admin changes, before enabling
   automatic retries across the application.

Compare a direct client `fetch()`, which has its own retry behavior, and a full offline reload,
which still needs a way to load the app. Treat [durable offline edits](#optional-examples) as a
separate storage and conflict-resolution exercise.

### Motion and navigation

During [styling](../09-roadmap.md#astryx), try [view transitions][motion], stable in
[React 19.3](https://react.dev/blog/2026/09/09/react-19-3), for adding, completing and moving tasks,
revealing streamed content and opening a task from its list. Compare a return link with browser
Back. Check focus and scroll restoration. Test direction in English and Hebrew, then disable motion
through the [accessibility menu](../01-architecture.md#accessibility-preferences) and the operating
system independently. Every change should remain understandable without motion.

[motion]: https://nextjs.org/docs/app/guides/view-transitions

## Experiments

### What should someone see when opening a private link?

Compare a signed-out visit to `/he/tasks/42` with the starter's current
[localized redirect](../../src/app/[locale]/account/page.tsx). A
[redirect](https://nextjs.org/docs/app/api-reference/functions/redirect) takes the visitor to
sign-in. An in-place sign-in prompt can keep the task URL visible. In either flow, verify access
again after sign-in before returning any task data.

In a disposable local build, try the experimental flag
[`authInterrupts`](https://nextjs.org/docs/app/api-reference/config/next-config-js/authInterrupts).
Keep it out of the starter configuration while evaluating it.

- Signed out. Call
  [`unauthorized()`](https://nextjs.org/docs/app/api-reference/functions/unauthorized) from the
  page's awaited session check. Render a localized
  [`unauthorized.tsx`](https://nextjs.org/docs/app/api-reference/file-conventions/unauthorized) with
  a sign-in link. The root layout cannot call this function.
- Signed in as another owner. Use
  [`notFound()`](https://nextjs.org/docs/app/api-reference/functions/not-found) for a private task
  whose existence should remain hidden. Compare with the
  [admin lookup](../../src/features/admin/users.ts).
- Signed in with read-only access to a known shared list. Try experimental
  [`forbidden()`](https://nextjs.org/docs/app/api-reference/functions/forbidden) for an edit page.
  Enforce write permission again in the action.

Check the HTTP response and the visible page separately. Before streaming, expect 401 for missing
authentication. Repeat behind a Suspense fallback that has already streamed. The response keeps 200
and Next.js renders the sign-in UI with `noindex`. Verify that neither response contains private
task data. Try direct visits with and without JavaScript and client navigation.

### Can handling a failure accidentally cancel a redirect?

Trace [`getAdminUser`](../../src/features/admin/users.ts). It can redirect a signed-out visitor,
call `notFound()` for a missing user or fail while reading the database. Next.js implements the
first two by throwing internal signals. A caller that catches everything and returns a generic error
would replace all three outcomes with the same message.

Keep the catch around the operation you can recover from. For example,
[`getAccountSession`](../../src/features/auth/session.ts) reads `headers()` before catching a failed
session lookup. Framework signals from that call already reach Next.js.

The [display-name action](../../src/app/[locale]/account/actions.ts) and
[linked provider lookup](../../src/app/[locale]/account/sign-in-methods.tsx) catch failures from
helpers that call `headers()` internally. In some rendering modes Next.js uses thrown signals to
control prerendering. Both handlers call
[`unstable_rethrow(error)`](https://nextjs.org/docs/app/api-reference/functions/unstable_rethrow)
first, before logging or returning a fallback. It passes recognized signals back to Next.js. For
ordinary errors the handler continues, preserving the draft or showing unavailable sign-in methods.
The stale-session redirect stays outside the catch.

For tasks, compare a missing task with a failed query. Keep `notFound()` outside the catch when
possible. If a helper handles navigation internally, check that a broad catch still lets the
framework render the missing page. Revisit the
[unstable API on upgrades](../02-technology-stack.md#review-experimental-features-on-upgrades).

### Should a task editor customize the viewport?

Inspect the first response on a phone. Next.js already sets `width=device-width, initial-scale=1`.
Open the keyboard, edit a long description and check that the focused field and Save remain
reachable. Preserve [browser zoom][zoom].

When adding [Light, Dark and System](../09-roadmap.md#accessibility), compare the
[static viewport and dynamic generateViewport exports][viewport]. A static `themeColor` can use
media queries for System. Try a dark device with Light selected in the app. The device query alone
will still match dark. Check the browser toolbar where supported, native controls and high contrast
on first load and after changing the selection. Only advertise color schemes that the page supports.

Consider `generateViewport()` if the initial values depend on a saved choice read during the
request. Keep the lookup small because the viewport must be ready before streaming can start. Test
changes made while the page is open separately from a reload.

[viewport]: https://nextjs.org/docs/app/api-reference/functions/generate-viewport
[zoom]: https://developer.mozilla.org/en-US/docs/Web/HTML/Reference/Elements/meta/name/viewport

### When would Next.js Draft Mode help?

Imagine publishing a reusable packing checklist. An editor previews a revision at the same public
URL while visitors still see the published checklist. Try
[Draft Mode](https://nextjs.org/docs/app/guides/draft-mode) only if the example gains public
templates. Authorize the editor, select the right revision and
[disable preview](https://nextjs.org/docs/app/api-reference/functions/draft-mode) when finished.
Check both browsers before and after publishing. Private task autosave works independently.

### Which pages belong in a sitemap?

For a public template catalog, review
[page metadata](https://nextjs.org/docs/app/api-reference/functions/generate-metadata). Give each
published translation its own canonical URL and localized description. Try Open Graph and Twitter
cards. Use `metadataBase` to resolve relative metadata URLs against the public origin.

Start with one
[`src/app/sitemap.ts`](https://nextjs.org/docs/app/api-reference/file-conventions/metadata/sitemap)
returning `MetadataRoute.Sitemap`. Build canonical public URLs with the public origin,
[configured locales](../../src/i18n/locales.ts) and [`getPathname`](../../src/i18n/navigation.ts).
Exclude previews, personal tasks, account and admin routes. Enforce access independently of what
appears in the sitemap.

The [automatic language links](../01-architecture.md#language-and-navigation) already describe
equivalent pages. Try publishing a template in only one language. If the routing table can no longer
predict which translations exist, disable automatic links and use
[`alternates.languages` in the sitemap](https://next-intl.dev/docs/environments/actions-metadata-route-handlers#sitemap)
for the published versions. Check that every version lists itself and all available translations.

Next.js caches the sitemap by default. Choose how to invalidate it when translations change. In a
production build, fetch the XML once to populate the cache, then publish and withdraw a second
translation. After each change, verify that the URL entries and reciprocal language links update
within the chosen freshness window without rebuilding.

Try [`generateSitemaps()`](https://nextjs.org/docs/app/api-reference/functions/generate-sitemaps)
with a small sample split into two files. It supplies file IDs. The sitemap function receives each
ID as a promise resolving to a string in Next.js 16. Check that each expected URL appears as a
primary entry exactly once across the files. One file can cover both languages. Split for scale
before reaching either [sitemap limit][limits], 50,000 URLs or 50 MB uncompressed.

[limits]: https://developers.google.com/search/docs/crawling-indexing/sitemaps/build-sitemap

## Optional examples

Revisit these individually after the starter variant decisions. Each should answer a real question.

- [Labels](https://www.postgresql.org/docs/current/ddl-constraints.html) — Can a task have many
  labels without duplicate assignments or links across accounts?
- [Attachments](https://developer.mozilla.org/en-US/docs/Web/HTML/Reference/Elements/input/file) —
  How do uploads, private downloads and deletion follow task ownership?
- [Sharing](https://nextjs.org/docs/app/guides/authentication) — How do viewer and editor
  permissions affect a form left open when access changes?
- [History](https://orm.drizzle.team/docs/transactions) — Which changes need an atomic history entry
  and what should be retained after deletion?
- [Recurrence](https://www.rfc-editor.org/rfc/rfc5545) and [reminders](https://nodemailer.com/) —
  How should a scheduled job handle daylight saving changes, retries and duplicate delivery?
- [Offline edits](https://developer.mozilla.org/en-US/docs/Web/API/IndexedDB_API) — How does a
  pending change reconcile after reconnection or an account switch?
- [Live updates](https://developer.mozilla.org/en-US/docs/Web/API/Server-sent_events) — When does a
  second tab need immediate updates and how should it protect a local draft?
- [Reordering](https://www.w3.org/WAI/WCAG22/Understanding/dragging-movements.html) — Can someone
  move a task with a keyboard or single click as well as by dragging?
