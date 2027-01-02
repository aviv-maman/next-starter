# Task scenarios

Start at the empty public home. Use these examples later in the [roadmap](../09-roadmap.md) with
disposable users and seeded tasks. Run each case in English and Hebrew. Keep the same list for
browser traces so a change in data cannot hide a regression.

## Forbidden lab

Use a disposable route at `src/app/[locale]/lab/denied/page.tsx` and create the fallback beside it.
Exercise both `/en/lab/denied` and `/he/lab/denied`. Never use a query parameter as a role in the
starter.

**Learning build only.** Read the
[file convention](https://nextjs.org/docs/app/api-reference/file-conventions/forbidden),
[function](https://nextjs.org/docs/app/api-reference/functions/forbidden) and
[authInterrupts flag](https://nextjs.org/docs/app/api-reference/config/next-config-js/authInterrupts).
All remain experimental. Run this as a separate local copy with static test roles and no
credentials.

1. Enable `experimental.authInterrupts: true` only there. Add a leaf test page and a localized
   `forbidden.tsx` in its segment. Keep the fallback a Server Component without props. Use a
   translated heading and a link back. Check the bundle since a boundary can reach ordinary
   visitors.
2. Use three synthetic cases. Missing identity redirects to the localized sign-in fixture. A member
   invoking a restricted operation calls `forbidden()`. An admin sees a synthetic directory. Call
   the function before returning privileged data and outside a broad catch. The root layout cannot
   call it. Keep a missing or foreign task indistinguishable from a 404.
3. First deny before any shell is sent. Inspect HTTP 403 and robots noindex. Then flush a Suspense
   fallback before denying and check the forbidden screen with the original HTTP 200. Record the
   distinction between HTTP status and displayed UI. Repeat after client navigation.
4. Try the same read in a Route Handler and the mutation in a Server Action. Recheck permission per
   entry point. Verify no sensitive payload, zero changed rows for a denied action, usable keyboard
   return and RTL. Inspect response bodies and navigation with JavaScript off.
5. Remove the fixture and flag after recording the lesson. Use the release behavior defined in
   [milestone 6](../09-roadmap.md#6-compare-failure-responses-and-access-denial). A generic error
   boundary is for unexpected errors.

### Minimal experiment

Use this server-only example as the page body of the test route. Replace the literal fixture role
between runs and request a direct document each time. Keep the policy local to the fixture.

```tsx
import type { ReactElement } from "react";
import { forbidden } from "next/navigation";

export default async function LabPage(): Promise<ReactElement> {
  const role: string = "member";
  if (role !== "admin") forbidden();

  return <main id="main">Sample directory</main>;
}
```

For the localized fallback use the same heading and home-link pattern as the locale 404. Replace the
English fixture text with catalog messages for the bilingual run. Inspect the response status in a
production build before adding a suspended child.

## Read the list

Use `/[locale]/tasks?status=active` or `?status=completed`. All omits the parameter. Reject invalid
cursor data and reset to the first page when filters change. Use current typed pathnames and keep
the browser Back action predictable. Link to a task by UUID. Pass filter and cursor back explicitly.
Use stable IDs as keys. Wrap user text in a bidi boundary. Keep the list in a Server Component and
row interactions in small Client Components. Label checkboxes with the title and current intent.

### Loading

Seed 65 rows for one user and 3 for another. Start with an immediate route. Throttle the directory,
then the list alone. Measure time to usable controls, first row and complete list. Compare
`loading.tsx` with a narrower Suspense boundary. An empty state requires a successful read. Keep
owner and availability checks before streaming. Compare metadata for direct and client loads. Use
React `cache` for duplicate render reads only. Test link hover, a keyboard visit and a slow direct
visit separately. Review navigation with
[Next.js instant tooling](https://nextjs.org/docs/app/guides/instant-navigation).

### Partial prefetching

Start from the nonce-protected production baseline. Capture HTML, nonce, RSC requests and bytes for
one visible link, one below the fold and a return visit. Compare a default link with disabled
prefetch. A prefetch can include request-bound UI. A cached static document cannot predict the next
nonce.

Use a separate local build with public synthetic data. Apply [the paired skills](../skills.md) to
test Cache Components first. Put a static help paragraph behind `use cache`, set cacheLife, attach a
tag and measure reuse, stale reads and invalidation. Then add the dynamic list boundary. Test
partial prefetching only in that copy. Use the same production measurements on cold and warm
navigation. Exercise the installed testing API for immediate feedback on missing loading states. If
a static-shell exercise requires a different policy, use a separate disposable origin. Keep
per-request nonces in the actual starter. Never cache personalized payloads to make a demo pass.

## Offline

Save a title while disconnected before the request, during a database delay, then after commit but
before receipt. Restore the connection. Announce an uncertain outcome, query the committed row and
reconcile its creation ID or revision. Keep the draft only while the owner still matches. Exercise
the installed offline hook separately. Keep sign-in proofs, private tasks and pending writes out of
service workers and persistent browser queues. Offline writes remain a learning comparison.

## Motion

Build [View Transitions](https://nextjs.org/docs/app/guides/view-transitions) around meaningful
changes. First try one named row across list and detail, then distinguish enter, exit and update.
Use an owner-scoped stable transition name and ensure it is unique in the document. Test a slow
navigation where the destination first shows a placeholder. Avoid representing a failed save as a
completed transition.

| Flow                       | What to observe                                                                                                      |
| -------------------------- | -------------------------------------------------------------------------------------------------------------------- |
| Create and filter          | Insert the row without moving focus from the entry field. Transition the filtered region and announce the new count. |
| Complete and reopen        | Track the same row across state and hide it when it leaves the current filter. Check rollback.                       |
| Detail and edit            | Connect a title to its detail, navigate back using browser history and preserve scroll position.                     |
| Language and preferences   | Keep the header recognizable in RTL. Do not animate the entire page when text size changes.                          |
| Account and administration | Animate directory to profile and back. Suppress shared names on account replacement and secret screens.              |

Use reduced motion, unsupported browsers and failed navigation as first-class test cases. Keep names
unique and scope transition styles locally. Measure interaction latency and layout shift with motion
on and off. A blocked animation must never delay a save, focus movement or alert.

While one row animates out, click a visible control on a second row. Repeat with a tap and with the
keyboard. Verify that the intended task changes exactly once and focus stays on the expected
control. If input is lost, narrow the animated region or skip that transition.

Test system and menu reduced motion independently. Inspect `::view-transition-group(*)`,
`::view-transition-old(*)` and `::view-transition-new(*)` as well as the underlying elements. Verify
that the final state appears without movement and the controls remain usable.
