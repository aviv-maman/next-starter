# To-do starter roadmap

## Resume here

**Milestone 1 of 11 · Design review.** The bilingual foundation runs. The 13 tables, tasks and
accounts are planned. Start from the working tree, including uncommitted docs. The
[evidence checklist](#evidence-checklist-for-the-first-review) records completed checks and gaps.

**Next conversation.** Trace one invited GitHub registration from the localized page to the first
session. Use [the route map](01-architecture.md), [account rules](04-authentication.md) and
[database design](03-database.md). Explain each row read or written, when it commits and why it
exists. Show what the browser receives. Repeat with two tabs redeeming the same invitation. The
expected result is one account, one provider link and one redemption. Show the failure and rollback
path. Discuss only this example first.

**Before feature implementation.** Finish the five walkthroughs below. Work through one per
conversation or continue when requested. For each one, record the outcome against the contract. A
written default keeps the walkthrough concrete. Only mark a decision as owner-confirmed after an
explicit response. Resolve conflicts and update the affected contract before the first feature.

| Review | Example to trace                                   | Evidence required                                                                               | Status  |
| ------ | -------------------------------------------------- | ----------------------------------------------------------------------------------------------- | ------- |
| 1A     | Invited registration and returning GitHub identity | Browser binding, inbox proof, concurrent redemption, rollback and session issuance              | Next    |
| 1B     | First private task                                 | From form to owner-scoped row and reload. Show a duplicate submit and the other owner's result. | Planned |
| 1C     | Two edits from the same revision                   | Show the winning update, preserved draft, retry and focus after a conflict.                     | Planned |
| 1D     | Address changes during sign-in                     | Cover valid and incorrect codes, pending 2FA, session replacement, rollback and notifications.  | Planned |
| 1E     | Recovery and deletion                              | Walk a lost primary, lost factor, linked methods, deletion, retained events and admin limits.   | Planned |

The remaining foundation measurements are in the evidence checklist. After the walkthroughs and
measurements pass, finish milestone 1. Then follow the milestones in order. The numbered framework
topics are exercises to use alongside them.

### What to write each time

In a new conversation in this checkout, use one of these messages. The agent reads the saved
position and reports the next concrete action. The short form always starts in discussion mode.

- **Resume or learn** — “Resume from the roadmap. Walk me through the next step. No code yet.”
- **Record a change** — “Record this decision and update the affected examples and checks. Stop
  there.”
- **Implement after review** — “Implement the reviewed step only. Run its checks, update the roadmap
  and stop for review.”
- **Stop for today** — “Record where we stopped, the evidence and the next action in the roadmap.”

### What to record

Update the position and next conversation above after a working session. Keep the decision itself in
its owning guide and link to it here. Append a short entry under the affected milestone. Use the
same entry for a resumed step. Keep evidence tied to the revision or working tree tested.

```text
Milestone and step — date, branch, revision or local diff
Behavior — one example and its expected result
Decision — what changed, who confirmed it, why, and the contract link
Learning — API, installed version, status, measured result and fallback
Checks — command or browser scenario, actual result, failures and skips
Next — one specific action, any blocker and whether the step has passed
```

A discussion can change the design without starting implementation. If the next session cannot see
the recorded files, retrieve the working branch or local changes before treating older instructions
as current. Keep implementation and publication instructions explicit.

## Product decisions

Use the [architecture and screens](01-architecture.md), [database](03-database.md) and
[account flows](04-authentication.md) as the design contract for these steps.

**Scope from our discussions.** A reusable private task example, English and Hebrew, accessibility,
GitHub, Google, inbox codes, explicit linking, email changes, two-factor authentication, recovery,
deletions, preferences, administration and registration controls. Keep the compiler and motion work.
Build sign-in without Better Auth and defer passkeys.

**Proposed implementation details.** The exact table names, five migration batches, session timing,
registration default, second factor and deployment topology are concrete defaults for the review.
Record accepted changes in the contract once, then refer to it from each milestone.

One person gets one private list. Create, read, edit, complete, reopen and delete tasks. Bookmark
All, Active or Completed. Keep the example removable. Leave teams, projects, sharing, assignments,
priorities and deadlines outside this starter. Use Astryx after measuring native HTML. Preserve
English, Hebrew, RTL, the accessibility controls and a keyboard path in every feature.

| Area        | Decision                                                                                                                                                                |
| ----------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Application | [One Node.js App Router app](01-architecture.md), npm, strict TypeScript, Biome, next-intl, Zod for future validation and a scheduled mail worker.                      |
| Data        | [PostgreSQL and Drizzle](03-database.md), stable user IDs, revocable database sessions, one verification table with distinct purposes.                                  |
| Access      | [GitHub, Google and email OTP](04-authentication.md), explicit linking, authenticator app 2FA, recovery, invited registration by default. No passwords. Defer passkeys. |
| Privacy     | Server authorization on every operation. Administrators moderate accounts without access to tasks.                                                                      |
| State       | [URL, browser cookie, React and account storage](learning/preferences.md) each have a defined owner.                                                                    |
| Learning    | Retain the Rust compiler. Use View Transitions across the product. Keep experimental route and cache exercises in disposable builds.                                    |
| Delivery    | One Node application behind Caddy. Add the database and worker when the identity milestone begins. Use the same authorization and CSP on every deployment.              |

## Working agreement

Confirm the walkthrough outcomes and design together before writing any feature code. At the start
of a later step, summarize its documented behavior, the reason for it and a concrete example. Bring
up a previously settled decision only if new evidence or a changed requirement affects it.

Read the design and acceptance cases together before implementing each flow. Show the smallest
working change and compare it to the documented behavior. Update this roadmap with evidence before
advancing. A failed check stops that milestone. A change to a decision requires a written reason and
updated tests before the affected code. Keep work local for review. The sequence below is the build
order.

## Review map

| Starting point        | Read together                                                                                                               | Deliverable                                                |
| --------------------- | --------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------- |
| Foundation            | [Request and provider boundaries](01-architecture.md), [configuration](06-configuration.md)                                 | Public English/Hebrew baseline and disposable denial lab   |
| Tasks                 | [List behavior](learning/tasks.md), [forms](learning/forms.md), [tables](03-database.md)                                    | Owner-scoped CRUD, filtering and a repeated-submit test    |
| Identity              | [Account rules](04-authentication.md), [security](07-security.md), [session examples](learning/react-state-and-sessions.md) | Identity, notifications, recovery, deletion and race tests |
| Preferences and admin | [Precedence](learning/preferences.md), [admin rules](04-authentication.md#administrators)                                   | Cross-device settings, roles and audited operations        |
| Delivery              | [Checks](05-delivery.md), [deployment](08-deployment.md)                                                                    | A measured, repeatable production build                    |

### Change boundaries

Keep the running foundation as a review point in Git. Take one feature branch per deliverable. Start
each change by writing its acceptance example with synthetic data. Link that example to the page,
server check and affected tables. Show the working screen before refactoring. Verify production
behavior after a package or flag change. Mark a milestone complete only with its evidence.

Keep React 19.3 motion available without an extra experimental Next flag. Restrict experimental
offline, navigation interruption, prefetch and cache behavior to exercises. Keep typed links, the
Rust compiler and global missing-page handling in normal builds. The security policy stays active
while learning. See [the feature matrix](02-technology-stack.md).

## Milestones

Read the numbered items in each milestone from top to bottom. Give each requested change one
observable outcome. Revisit the linked learning examples while building their feature.

### 1. Verify the foundation

- Trace an unprefixed visit through Proxy, the URL locale, cookies, catalogs, metadata, HTML and
  provider boundaries. Test Hebrew with a conflicting cookie and browser language. Verify typed
  routes and generated translation declarations from a clean checkout.
- Compare production and development for the home page, missing route, missing file and injected
  failures. Check fresh script nonces, localized recovery, focus and keyboard navigation at 200%.
- Record the installed releases, experimental flags and production payload before styling.
- **Exit** — [verification](05-delivery.md#verification) passes without credentials or services.
  Record the browser and runtime baseline. Review the [data contract](03-database.md) before any
  feature.

### 2. Learn route denial

- Run the [forbidden lab](learning/tasks.md#forbidden-lab) in a disposable copy with synthetic
  roles, one server read and one form mutation. Translate the fallback and return link.
- Compare denial before rendering with denial after a streamed fallback. Inspect HTTP status, robots
  metadata, back navigation, direct access, keyboard focus and an attempted mutation.
- **Exit** — document the 403 versus streamed 200 behavior. Remove the test route and flag. Keep
  production checks in the data layer and use explicit 403 responses for protected APIs.

### 3. Add and filter sample tasks

- Render a localized empty list and title field with sample state confined to the current page.
  Label the reset-on-reload behavior. Add a validated form action, pending label and field feedback.
- Compare native controls with Astryx for the same form, including before hydration. Keep the native
  form contract. Use URL filters and stable row IDs. Add a row transition with reduced-motion
  fallback.
- **Exit** — add, correct and filter samples in both languages by keyboard at 320px and 200% text.
  Compare bundle size and focus. Sample data never becomes a shared server singleton.

### 4. Introduce storage and the first identity

- Add Drizzle, node-postgres, migrations, server validation, local mail capture and worker. Create
  users, social accounts, sessions, verifications, invitations, recovery codes, security and audit
  history, rate limits and mail outbox. Start with a disposable invitation from the operator CLI.
- Implement GitHub, registration checks, contact confirmation and first session. Use fake provider
  responses before live credentials. Offer recovery codes. Build sign-out and the protected task
  landing page before saving any private data.
- **Exit** — verify fresh migrations, returning provider ID, denied registration, concurrent
  invitation redemption, expiry, sign-out and two independent accounts. Check each database result.

### 5. Save private tasks

- Add the [tasks table](03-database.md#tasks) and seed two owners. Replace samples with a scoped
  server read and a validated create action. Paginate with URL filters and a stable cursor.
- Add detail links and a return path with filter and cursor. Separate loading, empty, inaccessible
  and failed results. Avoid task content in metadata or URLs.
- **Exit** — reload both accounts, open the same link under both, retry a lost creation response and
  submit a stale form after an account change. One person sees only their own saved rows.

### 6. Complete the task lifecycle

- Add editing with revision checking, completion, reopening and confirmed deletion in that order.
  Start with the committed result, then add optimistic completion with rollback and conflict
  feedback.
- Preserve a rejected draft for its owner. Add transitions across list, detail, filter, edit and
  removal. Restore focus deliberately when the active row disappears.
- **Exit** — run [task scenarios](learning/tasks.md), race two edits, delay a read, reject an
  update, drop a response and navigate through history. Verify persisted results, RTL and status
  messages.

### 7. Finish primary sign-in

- Add Google, then inbox codes, linking, unlinking and explicit email sign-in enablement. Use
  provider subjects for identity and separate registration, contact proof and sign-in purposes.
- Add session management, personal activity and alerts. Reconcile restored tabs and storage
  failures. Translate cancellation, expiry, resend, last-method and access-denied states.
- **Exit** — test every method alone, linking from an existing account, an expired invitation and
  each registration mode. Run the [account matrix](04-authentication.md#acceptance-checks).

### 8. Protect account changes and recovery

- Add confirmed TOTP enrollment, the second step for every method, one-time backup codes and
  removal. Test primary recovery separately from losing an authenticator. Include a fake clock.
- Add routine two-inbox changes, contact replacement, security notices and confirmed deletion.
  Verify method continuity, changed ownership, mail queue writes and rollback.
- **Exit** — pass the ownership regression, replay protection, factor recovery and deletion with
  private tasks. Verify cascades, retained audit data and session invalidation.

#### Ownership regression

Use two real PostgreSQL connections and explicit barriers. Pause correct verification after code
consumption and before account selection. Start an address change on the other connection. Verify
the wait when locks serialize the writes. Exercise the reverse acquisition order too. Repeat with a
wrong guess, an unclaimed address becoming claimed and a transfer between people. An earlier proof
cannot issue a session to a later owner or reappear after cleanup. Force cleanup failure and retry
the same destination proof. Assert that no success event or notification survived rollback. Verify
both social IDs with email login disabled.

### 9. Personalize the starter

- Add the preferences table. Save communication language and time zone first. Show them in a
  notification preview and timestamps. Build device theme and reset alongside existing controls.
- Demonstrate currency, units, date format and week start in a settings preview. Protect the simple
  task model from fields that exist only for a lesson.
- **Exit** — check reload, malformed cookies, blocked writes, two devices, sign-out, cross-tab
  resets, first paint and Hebrew formatting. URL language always wins on direct visits.

### 10. Administer registration and accounts

- Add audited operator role assignment, directory search, status filters, cursor navigation and
  member detail. Implement invitations, session revocation, ban and unban in that order.
- Apply [admin policy](04-authentication.md#administrators) at each entry point. Reject stale
  writes. Add directory-to-detail and return transitions with focus restoration.
- **Exit** — force an audit rollback, reject disabled actions, expire a temporary ban and confirm
  revoked sessions stay revoked. Verify no task content appears in admin responses.

### 11. Rehearse delivery

- Repeat the nine [framework exercises](#framework-review) and
  [motion comparisons](#motion-and-navigation) against tasks, preferences, security and
  administration. Record the outcome of every experiment.
- Build a disposable copy without tasks. Restore a database backup, replay migrations, test queue
  retries and retention. Walk through both languages behind the deployment proxy.
- **Exit** — pass CI, independent identity review and the [release rehearsal](08-deployment.md).
  Check that experimental routes and failure fixtures are absent. Publish only with approval.

## Framework review

### Framework topics by milestone

| Milestone | Topics           | Evidence to keep                                                                       |
| --------- | ---------------- | -------------------------------------------------------------------------------------- |
| 1         | 1, 2, 7, 8, 9    | Request trace, runtime versions, recovered focus, bytes and assistive-technology notes |
| 2         | 1, 3, 6, 7       | Pre-stream and post-stream denial status, rendered fallback and unchanged fixture data |
| 3         | 2, 4, 5, 8, 9    | Form comparison, hydration behavior, first motion trace and RTL keyboard path          |
| 4         | 1, 3, 6, 7       | Callback sequence, database result, rollback evidence and expired-session response     |
| 5         | 2, 3, 5, 6       | Owner-scoped plan, direct URL results, retry and account-switch behavior               |
| 6         | 3, 4, 5, 7, 8, 9 | Two-tab conflict, optimistic rollback, focus and list-to-detail navigation             |
| 7         | 1, 5, 6, 7       | Provider matrix, cross-tab refresh and language-specific failure states                |
| 8         | 3, 5, 6, 7, 8    | Controlled ownership race, backup proof, restored address and deletion results         |
| 9         | 2, 4, 5, 8       | Storage precedence, initial HTML, OS changes and account reset                         |
| 10        | 1, 3, 5, 6, 8, 9 | Direct denied actions, audit atomicity, directory navigation and query cost            |
| 11        | 1–9              | Production comparison, restore timing, experimental cleanup and release decision       |

For each version-specific case in the
[release exercises](02-technology-stack.md#release-exercises-by-minor-version), record its result on
the milestone that owns that screen. Include motion in all affected navigation and interaction
checks. Keep one implementation sequence.

Apply each exercise where its screen first appears. The step numbers index topics across milestones.
Record the installed version, release status, evidence and fallback in the milestone review. Follow
the [framework policy](02-technology-stack.md) when release notes and examples differ.

### 1. configuration, routing and Proxy

The existing [configuration](../next.config.ts), [routing](../src/i18n/routing.ts) and
[Proxy](../src/proxy.ts) are references for the rebuild. Verify these choices again in the first
production build.

- Keep [typed routes](https://nextjs.org/docs/app/api-reference/config/next-config-js/typedRoutes)
  and shared route names. Use `/en/tasks` and `/he/tasks` for the same list. An explicit URL wins
  over the language cookie, then browser preferences, then English. Keep alternate language links.
  Leave API paths, future provider callbacks and public files outside locale routing.
- Use [Proxy](https://nextjs.org/docs/app/getting-started/proxy) for locale routing and script
  nonces. Check the session and task owner where server code reads or writes tasks. Verify that
  unknown routes and missing files that return HTML also receive the nonce policy.
- Keep [nonce-based CSP](https://nextjs.org/docs/app/guides/content-security-policy) as the
  baseline. It requires dynamic rendering. Test partial prerendering separately because a static
  shell cannot know the next request's nonce. Keep the
  [prefetching exercise](learning/tasks.md#partial-prefetching).
- Keep TypeScript handlers and
  [Turbopack's default cache cleanup](https://nextjs.org/blog/next-16-5). Keep the current
  experimental
  [Rust compiler](https://nextjs.org/docs/app/api-reference/config/next-config-js/turbopackRustReactCompiler)
  enabled with `reactCompiler: true` and `experimental.turbopackRustReactCompiler: true`. Retain the
  current strict route and global 404 settings. Verify typed links, localized 404s and a production
  build on every framework upgrade.

Check direct visits in both languages, Hebrew direction, switching languages with a task filter,
alternate links, OAuth callbacks without locale redirects, and fresh nonces on repeated 404s.

### 2. Server and Client Components

Start the task page as a
[Server Component](https://nextjs.org/docs/app/getting-started/server-and-client-components). Read
the signed-in user's tasks on the server. Keep All, Active and Completed as links using the URL
query. Browser history, reloads and language changes should preserve the selected filter.

Use a named title input and a Server Action for Add Task. The browser can accept text without React
tracking every keystroke. Try a small Client Component for inline errors and pending feedback with
[useActionState](https://nextjs.org/docs/app/guides/forms). Pass translated labels from the server.
Check whether Astryx changes field ownership or submission before hydration.

Render the list and task titles on the server. Start with a form per task that submits the intended
completion state. Try optimistic feedback on one row during the state review. Keep the list on the
server because [use client](https://react.dev/reference/rsc/use-client) also brings the marked
module's imports into the client bundle. Recheck ownership inside every mutation.

Verify filtered URLs with Back and reload, rejected titles with drafts preserved, keyboard use in
both languages, and two users attempting to edit the same task ID.

### 3. Data fetching, metadata and rendering

#### 3A. Private reads and metadata

1. Check the session before reading tasks. On a direct signed-out visit, redirect to the localized
   sign-in page with HTTP 307. Where a route needs an individual task, look it up by owner and task
   ID before streaming. Return the same HTTP 404 for a missing task and another user's task.
2. Read the selected filter from the URL. Start with one owner-scoped query for the visible list.
   Use [React cache](https://react.dev/reference/react/cache) only for duplicate reads in the same
   server render. Keep sessions, permissions and tasks out of shared caches. After a write, refresh
   the affected list and check the result in both languages.
3. Give private pages a
   [localized title and robots metadata](https://nextjs.org/docs/app/api-reference/functions/generate-metadata#robots).
   Use a generic title such as My tasks. Keep private text out of titles and social previews. Verify
   `noindex` in the initial HTML and after navigation. Enforce privacy on the server.

#### 3B. Streaming and loading feedback

Start with complete HTML on a direct visit. Compare this with a localized Suspense fallback around
the list after access checks. Keep the heading, filters and Add Task form usable during the wait.
Avoid an outer `loading.tsx` that could
[commit HTTP 200 before a redirect or 404](https://nextjs.org/docs/app/api-reference/file-conventions/loading#status-codes).
Distinguish loading, an empty list and a failed read. On the account page, test linked methods and
other sessions loading independently while the profile remains usable.

Use the [browser exercise](learning/tasks.md#loading) in a disposable production build. Compare
direct visits, reloads and client navigation in both languages. Test slow and failed reads, keyboard
focus, preserved drafts, fresh script nonces and switching accounts with Back. Record which
streaming boundaries improve the experience and keep only the independent panel streamed.

### 4. React state, hooks and effects

Keep saved tasks in PostgreSQL and the filter in the URL. Let a native field hold the draft unless
the editor needs its value on each keystroke. Keep pending feedback and errors with the form.
Calculate visible counts from the displayed tasks when the list is complete. A count across all
filters needs data for the whole list. Avoid copying derived values into state with an effect.

#### Try completing a task twice

Start by disabling only the pending row's completion control. Then run the
[repeated edit exercise](learning/forms.md#concurrent-edits). Mark a task complete and reopen it
before the first save finishes. Compare the baseline with
[useOptimistic](https://react.dev/reference/react/useOptimistic) for immediate feedback and one
[useActionState](https://react.dev/reference/react/useActionState) queue per task for ordered saves.
Send the requested state and expected revision. A queue in one tab cannot order another tab's edits.
Test each save failing, the remaining count, a second tab, an unrelated task and the result on
reload.

#### Try browser and context APIs

Compare server `await`, `use(context)` and `useContext` with the accessibility menu. Compare
[React 19.3's use(browser())](https://react.dev/blog/2026/09/09/react-19-3) for showing the device
time zone with `useSyncExternalStore` for following live reduced-motion changes. Reserve effects for
external synchronization such as moving focus after deletion. With the Rust compiler enabled,
measure rerenders before adding manual memoization.

### 5. Forms and validation

Start with native HTML, Server Actions and Zod. Use the task title to compare native and Astryx
inputs before adding a form library. Check the session and ownership on the server for every write.
Use localized validation messages, associate them with their fields and verify keyboard focus.

#### Add and edit a task

Try a title containing only spaces. The browser's required check lets it through. Trim and validate
on the server. A [React form Action](https://react.dev/reference/react-dom/components/form) that
returns an error object still resolves successfully and can reset uncontrolled inputs. Return the
safe submitted draft with expected errors. Keep it available for correction and retry. On success,
clear Add Task and show the confirmed title in Edit Task. Protect newer typing during a slow save.
Keep one-time codes and other secrets out of returned form state.

#### Unsaved edits and navigation

Compare the draft with the last confirmed value. A rejected save leaves real changes unsaved.
Reverting an edit clears the warning. Test two forms, remote updates, Cancel and Leave on locale
changes, and account switches. Never show a previous user's draft to the next account. Review
[navigation warnings](learning/forms.md#drafts) separately from persistent drafts.

Repeat the form review for email retries and account and admin actions. Compare a native GET form
with [next/form](https://nextjs.org/docs/app/api-reference/components/form) for admin search. Check
history, clearing filters and pagination in English and Hebrew with and without JavaScript.

### 6. Authentication and sessions

Open Add Task in one tab. Switch accounts in another tab, then submit the original draft before the
first tab notices. The browser now sends the new account's cookie. A valid session alone would let
the draft land in the wrong list.

- Bind each private form to the session that rendered it using a non-secret session reference. In
  the [Server Action](https://nextjs.org/docs/app/guides/authentication), check that reference
  against the current database session. Derive the owner from the session and recheck permissions in
  the write transaction. Reject a stale submission even for a new task without an existing owner.
- Renewal keeps the same session. Signing in again replaces it. After replacement, reload current
  data and require a fresh submission. Preserve an unsaved draft only for the same verified user.
  Clear private state on sign-out or an account switch. Never replay a pending write automatically.
- Send a session-change signal without identity or tokens. Recheck on focus and
  [page restoration](https://developer.mozilla.org/en-US/docs/Web/API/Window/pageshow_event) too.
  Pause private actions while the check is unresolved. Show a localized retry on failure.

Test Add Task, edit, account changes and admin actions with delayed notifications, blocked storage,
session expiry, renewal, reauthentication and switching accounts. Verify database results as well as
the visible page. Carry forward the [planned cross-tab cases](04-authentication.md#sessions).

### 7. Failures and recovery

- **Failed read.** Distinguish a failed lookup from an empty list. Keep the editor usable when the
  list fails. For unexpected errors, try the nearest
  [error boundary](https://nextjs.org/docs/app/api-reference/file-conventions/error) with `retry()`
  to fetch fresh data. Compare with `reset()`, which clears the error without requesting fresh data.
  Check that the global fallback works without providers, translations or monitoring.
- **Rejected write.** Return
  [expected errors](https://nextjs.org/docs/app/getting-started/error-handling) to the form.
  Preserve the draft for its owner. For a stale revision, let the user compare their draft with the
  saved version. Preserve framework redirects and missing-page responses.
- **Lost response.** If a save might have committed, tell the user the outcome is unknown. Simulate
  losing the reply after PostgreSQL commits. Retry the same creation with the same request ID and
  enforce uniqueness per owner. Verify one task survives the retry and two intentional submissions
  with identical titles create two tasks. Use separate IDs for code verification and task creation.

Run the [offline exercise](learning/tasks.md#offline) in a disposable build with
[useOffline](https://nextjs.org/docs/app/api-reference/functions/use-offline). Compare slow saves
with disconnected ones. Check keyboard focus, draft retention, reconnecting under a different
account and replay of pending actions before enabling automatic retries.

### 8. Accessibility

- Start with named native controls. Include the task title in each Edit and Delete button's
  accessible name. Isolate mixed-direction titles with `<bdi>` and keep logical keyboard order
  consistent in English and Hebrew.
- If a focused row disappears after deletion or filtering, focus the equivalent control in the next
  visible row, then the previous row if needed. When the list empties, focus Add Task. Leave focus
  alone if the user has moved elsewhere during a slow save.
- Use a localized [status message](https://www.w3.org/WAI/WCAG22/Understanding/status-messages.html)
  for a slow save, success or recovery without moving focus. Associate validation errors with their
  fields. On rejected submission, focus the first invalid field and check for duplicate
  announcements.
- Compare a specific input ref with
  [React 19.3 Fragment refs](https://react.dev/reference/react/Fragment) for the first available
  control in the editor. Test an invalid second field to see when explicit targeting matters.
  Preserve semantic groups and labels.

Follow the [accessibility checks](05-delivery.md#accessibility). Run axe on populated, empty,
pending, invalid and failed states. Manually check keyboard navigation, screen reader feedback,
visible focus, reduced motion and reflow at 320 CSS pixels with enlarged text in both languages.

### 9. Bundle size and runtime performance

Keep the Rust React Compiler enabled. Use the [measurement procedure](skills.md#performance-review)
for matching routes. Capture a new baseline for tasks with fixed synthetic data. Record the commit,
versions, build options, browser, cache state and request order. Repeat in English and Hebrew.

- Capture a whole-app [bundle snapshot](https://nextjs.org/docs/app/guides/package-bundling) and use
  `next-bundle-optimizer` in audit mode to trace changed imports. Count shared assets once. Measure
  actual browser transfers, decoded scripts, HTML and embedded page data separately. Embedded data
  already counts toward HTML. Compare the first Astryx form with its native version.
- Time how soon a user can type and save a task, how long confirmation takes and when the full
  response finishes. Repeat account reads with one, four and eight simultaneous requests against the
  four-connection pool. Compare time waiting for a connection, query duration and throughput.
- For a slowdown, consult [next-performance](https://www.skills.sh/vercel/next.js/next-performance)
  to identify whether the delay is on the server, during navigation or in browser startup. Use
  disposable data for Request Insights and verify improvements in a production build.
- Compare time to usable controls with and without motion across the flows below. Keep the Rust
  compiler and test data identical in both builds.

Record the measurements and tradeoffs when the screens exist. Keep reports local.

## Motion and navigation

Use [React View Transitions](https://react.dev/reference/react/ViewTransition) throughout the
rewrite where movement helps people follow a change. Use the
[transition skill](https://www.skills.sh/vercel-labs/agent-skills/vercel-react-view-transitions)
alongside the [Next.js App Router guide](https://nextjs.org/docs/app/guides/view-transitions). React
19.3 includes this API. Keep the default App Router configuration.

| Flow                 | What to try                                                                                          |
| -------------------- | ---------------------------------------------------------------------------------------------------- |
| Tasks                | Keep row identity through add, edit, completion, reopening, deletion and filter changes.             |
| Account and admin    | Follow a user from directory to details. Compare forward navigation, a return link and browser Back. |
| Sign-in and settings | Transition between email entry, code entry and 2FA without carrying private values across accounts.  |
| Streaming            | Compare a skeleton revealing a list with a direct content swap. Keep the editor usable.              |

Use stable names for shared elements, avoid animating unrelated regions and skip motion on account
switches. Compare Enter, Exit and Update with shared elements. Try `addTransitionType` for
direction. Check focus, scroll, RTL, reduced motion and browsers without animation support in every
flow. Keep feedback understandable without movement. Follow the
[motion exercise](learning/tasks.md#motion).

## Evidence checklist for the first review

**2027-01-02 · Local foundation on main.** The package and route cleanup passed the production
build, lint, type generation, TypeScript, 10 unit and catalog tests, and the full local browser
suite. The current working changes include the product design and route typing rules. Step 1A is the
next discussion. The owner walkthrough starts with registration.

Run the [delivery checks](05-delivery.md#verification) after every milestone.

The public app serves the localized home, CSP receiver and missing pages. Accessibility probes and
injected errors run only in disposable builds.

- [x] Keep both local error-prop edits, the directly reusable root layout, locale providers,
      accessibility menu, language switcher and localized 404 paths.
- [x] Strip obsolete runtime providers, packages, account routes, migrations and provider fixtures.
      Verify the retired session endpoint returns 404.
- [x] Run the production browser matrix, HTTP checks and recovery fixtures on the stripped app. All
      112 cases passed, including Chromium, WebKit, Firefox and mobile Chrome.
- [ ] Complete walkthroughs 1A–1E in [Resume here](#resume-here) and record the outcomes.
- [ ] Capture production bytes and manual screen-reader observations for the first comparison. Keep
      these as release evidence in the review.
