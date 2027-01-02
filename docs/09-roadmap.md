# To-do starter roadmap

## Resume here

**Current step — milestone 1, step 5.** `create-next-app` has replaced the old app on `rebuild/from-zero`.
The home at `/` shows the generated “Hello world!” page. [Run it](../README.md#run-locally) with
no service configuration. Compare with the local `reference/stripped-starter` branch at `49db100`.
See [reset evidence](#reset-evidence) for the generator choices and verification.

**Next conversation.** Walk through [tsconfig.json](../tsconfig.json) one option at a time. First
explain what `strict` already checks. Then demonstrate `noUnusedLocals` using one unused import
in a disposable copy. Show the compiler message and compare it with the editor and Biome. Keep
unused parameters as a separate lesson. Review each flag before turning it on. Leave the generated
page alone while studying configuration.

**Completed before the reset.** [Five examples](00-walkthroughs.md) traced the product and database
contracts using synthetic cases. The user delegated the walkthroughs and requested the reset.
Keep proposed feature details distinct from owner-confirmed choices. Verify the following cases
against real PostgreSQL in their implementation milestones.

| Review | Example to trace                                   | Evidence required                                                                               | Status            |
| ------ | -------------------------------------------------- | ----------------------------------------------------------------------------------------------- | ----------------- |
| 0A     | Invited registration and returning GitHub identity | Browser binding, inbox proof, concurrent redemption, rollback and session issuance              | Reviewed on paper |
| 0B     | First private task                                 | From form to owner-scoped row and reload. Show a duplicate submit and the other owner's result. | Reviewed on paper |
| 0C     | Two edits from the same revision                   | Show the winning update, preserved draft, retry and focus after a conflict.                     | Reviewed on paper |
| 0D     | Address changes during sign-in                     | Cover valid and incorrect codes, pending 2FA, session replacement, rollback and notifications.  | Reviewed on paper |
| 0E     | Recovery and deletion                              | Walk a lost primary, lost factor, linked methods, deletion, retained events and admin limits.   | Reviewed on paper |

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

Read the design and acceptance cases together before implementing each flow. Show the smallest
working change and compare it to the documented behavior. Update this roadmap with evidence before
advancing. A failed check stops that milestone. A change to a decision requires a written reason and
updated tests before the affected code. Keep work local for review. Follow the sequence below.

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

Use the scaffold as the control. Measure typed links and the Rust compiler at step 1.7. Add the
global 404 at milestone 6 and the full nonce policy at milestone 7. Follow the
[framework matrix](02-technology-stack.md) to keep cache and prefetch experiments isolated.

## Foundation contract

The gates below fix the build order and what crosses the reset. The running code is a behavioral
reference. Evaluate every setting against the feature that needs it.

| Keep across the reset                                                                                  | Recreate and explain                                                                                                                     | Leave behind                                                                                                |
| ------------------------------------------------------------------------------------------------------ | ---------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------- |
| Git history, design contracts, roadmap, learning notes, project rules, skill pins and installed skills | Generated application, strict TypeScript, compiler flags, locale routing, recovery, accessibility, providers, security headers and tests | Authentication package stack, legacy accounts, database artifacts, old mail delivery and deployment secrets |
| Node and npm policy, ignore rules, PR requirements and local review practice                           | Native form, styled comparison, browser tests, delivery scripts, hooks and CI for the new app                                            | Cached builds, generated types, editor state, provider fixtures and ignored environment files               |

### What is fixed before coding

- Use the existing repository, new scaffold in a disposable directory and one reviewable
  replacement. Keep the checked-in contracts as the authority if an old implementation differs.
- Keep all [21 pinned skills](skills.md) available locally. Use UI guidance when reviewing
  components, the compiler and TypeScript skills during configuration and the transition and
  performance skills across screens. The old auth-specific skills stay outside the restore set.
- Keep the current Rust React compiler as the target. The first plain template build is a
  measurement control. Preserve native keyboard behavior before theming. Add each optional provider
  only when it has a consumer. Separate the account and device choices in
  [preferences](learning/preferences.md).
- Replace the app files and their CI checks together. The feature delivery branch must build from a
  clean checkout. The surrounding learning repo and the scaffold have independent lifetimes.
- Keep the walkthroughs as the acceptance contract. Record changes to the design before implementing
  the affected feature. Ask before further installations or publication.

## Milestones

Work in numerical order. Each milestone ends with its own evidence.

### 1. Generate the app and understand configuration

**Entry** — use the [five examples](00-walkthroughs.md) and [foundation contract](#foundation-contract).
Steps 1–4 are complete. Step 5 is the next lesson.

1. **Inventory (done).** Check the Node pin, npm, package registry policy, the existing lock and the
   [feature matrix](02-technology-stack.md). Read the installed CLI and compiler guides. Record the
   reference commit, exact versions, local hook configuration and ignored file names. Never copy
   environment values. Capture the reference production baseline before removing its active entry.
2. **Generate separately (done).** With install approval, run the CLI matching the recorded Next.js patch
   in an empty temporary directory. Choose npm, TypeScript, App Router, src, Turbopack, the `@/*`
   alias and an empty template. Omit Tailwind, lint presets, compiler, generated agent files and
   nested Git initialization. Use `--skip-install` so dependency review comes before the install.
   Inspect the generated diff and compare its versions and defaults to the contract.
3. **Adopt the clean scaffold (done).** Preserve Git history, the docs, the skill lock, the local skills
   directory, ignore protection and the working rules. Replace the old app, tests, messages, build
   config, scripts and CI only in the rebuild branch as one coherent change with matching checks.
   Start with the generated app. No copying old components, CSS, catalogs or config files. Keep the
   Git guards operational during the transition. Use a clean worktree for the smoke test.
4. **Run the baseline (done).** After approved installation, start development, open the public root,
   inspect HTML before hydration and run a production build. Record what Next generates on startup.
   Keep the package lock. Verify clean installation and startup with no private environment.
5. **TypeScript.** Start from the generated tsconfig. Enable strictness, exact optionals, checked
   indexing and unused locals explicitly. Regenerate types before tsc. Add one invalid route and an
   unused import in a disposable fixture, confirm each diagnostic, then remove both mistakes. Use
   `PageProps` with the route literal when reading page props. Follow the layout and error examples
   in [conventions](02-technology-stack.md).
6. **Biome and delivery.** Explain the retained lint, typecheck, unit and CI checks. Verify the
   partial-commit fixture, LF and title validation. Map each setting to a failure it can detect.
   Edit configuration only where evidence justifies the change.
7. **Compiler.** Record one native production build, enable React Compiler and the Turbopack Rust
   compiler setting from the lock-compatible docs. Keep typed links and strict route validation.
   Capture the build banner, output sizes and a generated type error for an invalid href. Disable
   auto-upgrades and agent prompts as in the reviewed configuration.

**Exit** — a clean checkout serves a minimal home with no feature packages. Lint, fresh generated
types, unit checks and build pass. The owner can explain each changed default, how to reproduce the
scaffold and which tests justify the compiler flags. Keep the reference branch locally.

### 2. Build next-intl from the first request

1. Add next-intl and define the locale union, English default, direction map and typed navigation.
   Start with a single locale root page. Add the second catalog and typed English declarations.
2. Trace Proxy, request config, the locale layout, metadata and URL prefixes. Compare explicit
   Hebrew with English cookie and browser headers. Reject unsupported segments and handle missing
   files.
3. Compose a server-rendered header, localized home and language links. Keep the genuine URL,
   repeated query keys and hash. Send only client-required messages through the provider. Verify
   navigation with JavaScript disabled, cookies blocked and after history restoration.
4. Add fallback merging and catalog parity checks. Test a missing key, a missing argument, code
   within RTL text and a damaged catalog in a disposable build. Record the English fallback
   behavior.

**Exit** — direct visits, redirects, alternate links, metadata, initial language and direction match
in English and Hebrew. The server renders the correct locale and the client hydrates without a
flash. Use the [preferences examples](learning/preferences.md) for language precedence.

### 3. Establish accessible native controls

1. Add one main landmark, a skip link, a header, a language navigation label and a visible heading.
   Test the first Tab and the first Enter before implementing the menu.
2. Build accessible native disclosure, field labels, buttons and a form with failures using static
   samples. Associate an issue with its field. Make focus restoration predictable on close and
   retry.
3. Check a screen reader, keyboard only, no scripts, 320 CSS pixels, 200% text and forced colors.
   Test Hebrew with English code, numbers and a narrow viewport. Measure the native baseline.

**Exit** — every action is available and announced, the skip target is focusable and no controls are
clipped. Record a manual focus sequence and raw transfer size to compare at milestone 4.

### 4. Introduce Astryx

1. Use the selected library's official versioned integration. Review package and style changes
   individually. Keep tokens at the application boundary, direction-aware layout and native
   semantics. Start with typography, spacing, focus indicators and the bilingual header.
2. Compare the milestone 3 form before and after styling. Use the same DOM labels, RTL data, pending
   behavior and server validation. Check style order, no-script submission and bundle impact.
3. Use a small transition on language navigation. Compare document changes with and without browser
   support. Verify immediate focus and the system reduced-motion preference.

**Exit** — compare screenshots, keyboard order, rendered HTML, client bytes, contrast and text zoom.
Keep the native control whenever a wrapper breaks its behavior. Keep the task feature out of this
step.

### 5. Add browser preferences and providers

1. Draw the first-paint path for language, theme, accessibility and operating system defaults. Use
   the [storage rules](learning/preferences.md). Read browser choices on the server, normalize
   unrecognized options and render document attributes before the client takes over.
2. Add the provider only around actual consumers. Introduce text size, text spacing, contrast,
   grayscale, the reading font, link highlighting, cursor and reduced motion. Add device theme and
   reset.
3. Test media subscriptions, delayed reads, a write the browser silently ignores, a simultaneous
   reset and history restoration. Keep a local choice usable when persistence fails.
4. Compare reading the first snapshot with subscribing to an external store. Test two tabs and a
   second device separately. Keep account settings for milestone 14.

**Exit** — no preference flash on direct load. Reset works without rewriting the locale URL.
Keyboard focus is stable and the motion fallback works on every interaction tested so far.

### 6. Build error boundaries and learn forbidden

1. Implement localized missing pages and the global 404 for unmatched files. Reuse the layout with
   children only. Verify Hebrew recovery for direct URLs and a missing static file.
2. Introduce the local error screen, global document fallback and retry control. Isolate failures in
   disposable fixtures for a page, a layout and missing translation labels. Test keyboard retry.
3. Compare expected validation failures with exceptions, redirects and notFound. Check status before
   and after a streaming boundary. Avoid leaking diagnostics into the browser.
4. Run the [forbidden lab](learning/tasks.md#forbidden-lab) using synthetic identities. Check a
   protected read and mutation, both locales, noindex and the status of early and streamed denial.

**Exit** — verify 404, retry and fallback behavior. Record the 403 versus streamed 200 difference.
Remove the denial route and experimental flag. Keep authorization at the data boundary.

### 7. Verify the production baseline

1. Assemble the tested header policy, nonce forwarding and reporting receiver. Compare dev and
   production and repeat an HTML 404 twice. Check proxy exceptions, logging and CSP. Keep the local
   exercise server on loopback with synthetic data until all release protections pass.
2. Restore the test contracts from behavior. Recreate browser setup, HTTP fixtures and CI for the
   new implementation. Test the generated build from an isolated copy without local secrets.
3. Compare payload, time to interaction, keyboard path, manual screen-reader output and first paint
   with the native and reference builds. Use the same hardware and browser for comparable results.
4. Record each API's version, stability, benefit, fallback and failure test. Use the nine framework
   topics as the review index. Confirm that test-only pages and experimental switches are absent.

**Exit** — run the [delivery checks](05-delivery.md#verification) on a clean checkout. Verify the
public app behind the proxy. Record gaps against the reference and close them before saving user
data.

### 8. Add and filter sample tasks

- Use the UI, keyboard and theme baseline from milestones 3–5. Use synthetic samples only.
- Render a localized empty list and title field with sample state confined to the current page.
  Label the reset-on-reload behavior. Add a validated form action, pending label and field feedback.
- Compare native controls with Astryx for the same form, including before hydration. Keep the native
  form contract. Use URL filters and stable row IDs. Add a row transition with reduced-motion
  fallback.
- **Exit** — add, correct and filter samples in both languages by keyboard at 320px and 200% text.
  Compare bundle size and focus. Sample data never becomes a shared server singleton.

### 9. Introduce storage and the first identity

- For the first GitHub login, prove the inbox with purpose-specific mail. Email sign-in stays disabled.
- Add Drizzle, node-postgres, migrations, server validation, local mail capture and worker. Create
  users, social accounts, sessions, verifications, invitations, recovery codes, security and audit
  history, rate limits and mail outbox. Start with a disposable invitation from the operator CLI.
- Implement GitHub, registration checks, contact confirmation and first session. Use fake provider
  responses before live credentials. Offer recovery codes. Build sign-out and the protected task
  landing page before saving any private data.
- **Exit** — verify fresh migrations, returning provider ID, denied registration, concurrent
  invitation redemption, expiry, sign-out and two independent accounts. Check each database result.

### 10. Save private tasks

- Include ownership and the initial revision with the first task. Compare a retried creation with a new one.
- Add the [tasks table](03-database.md#tasks) and seed two owners. Replace samples with a scoped
  server read and a validated create action. Paginate with URL filters and a stable cursor.
- Add detail links and a return path with filter and cursor. Separate loading, empty, inaccessible
  and failed results. Avoid task content in metadata or URLs.
- **Exit** — reload both accounts, open the same link under both, retry a lost creation response and
  submit a stale form after an account change. One person sees only their own saved rows.

### 11. Complete the task lifecycle

- Add editing with revision checking, completion, reopening and confirmed deletion in that order.
  Start with the committed result, then add optimistic completion with rollback and conflict
  feedback.
- Preserve a rejected draft for its owner. Add transitions across list, detail, filter, edit and
  removal. Restore focus deliberately when the active row disappears.
- **Exit** — run [task scenarios](learning/tasks.md), race two edits, delay a read, reject an
  update, drop a response and navigate through history. Verify persisted results, RTL and status
  messages.

### 12. Finish primary sign-in

- Add Google, then inbox codes, linking, unlinking and explicit email sign-in enablement. Use
  provider subjects for identity and separate registration, contact proof and sign-in purposes.
- Add session management, personal activity and alerts. Reconcile restored tabs and storage
  failures. Translate cancellation, expiry, resend, last-method and access-denied states.
- **Exit** — test every method alone, linking from an existing account, an expired invitation and
  each registration mode. Run the [account matrix](04-authentication.md#acceptance-checks).

### 13. Protect account changes and recovery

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

### 14. Personalize the starter

- Browser theme and accessibility arrived in milestone 5. Test them now against saved account
  choices.
- Add the preferences table. Save communication language and time zone first. Show them in a
  notification preview and timestamps. Test theme and reset with the new account controls.
- Demonstrate currency, units, date format and week start in a settings preview. Protect the simple
  task model from fields that exist only for a lesson.
- **Exit** — check reload, malformed cookies, blocked writes, two devices, sign-out, cross-tab
  resets, first paint and Hebrew formatting. URL language always wins on direct visits.

### 15. Administer registration and accounts

- Add audited operator role assignment, directory search, status filters, cursor navigation and
  member detail. Implement invitations, session revocation, ban and unban in that order.
- Apply [admin policy](04-authentication.md#administrators) at each entry point. Reject stale
  writes. Add directory-to-detail and return transitions with focus restoration.
- **Exit** — force an audit rollback, reject disabled actions, expire a temporary ban and confirm
  revoked sessions stay revoked. Verify no task content appears in admin responses.

### 16. Rehearse delivery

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
| 1         | 1, 2, 9          | Generator diff, TypeScript probes, native build and Rust compiler comparison           |
| 2         | 1, 2, 3, 7       | Prefix and cookie trace, client catalog bytes and RTL metadata                         |
| 3         | 2, 5, 8          | Keyboard order, static HTML, text zoom and screen-reader notes                         |
| 4         | 2, 5, 8, 9       | Native versus styled baseline, hydration and reduced motion                            |
| 5         | 2, 4, 8          | Cookie snapshots, reset race, OS preferences and context updates                       |
| 6         | 1, 3, 6, 7       | Pre-stream and post-stream denial status, rendered fallback and unchanged fixture data |
| 7         | 1, 3, 7, 8, 9    | Nonce checks, production errors, accessibility evidence and payload comparison         |
| 8         | 2, 4, 5, 8, 9    | Form comparison, hydration behavior, first motion trace and RTL keyboard path          |
| 9         | 1, 3, 6, 7       | Callback sequence, database result, rollback evidence and expired-session response     |
| 10        | 2, 3, 5, 6       | Owner-scoped plan, direct URL results, retry and account-switch behavior               |
| 11        | 3, 4, 5, 7, 8, 9 | Two-tab conflict, optimistic rollback, focus and list-to-detail navigation             |
| 12        | 1, 5, 6, 7       | Provider matrix, cross-tab refresh and language-specific failure states                |
| 13        | 3, 5, 6, 7, 8    | Controlled ownership race, backup proof, restored address and deletion results         |
| 14        | 2, 4, 5, 8       | Storage precedence, initial HTML, OS changes and account reset                         |
| 15        | 1, 3, 5, 6, 8, 9 | Direct denied actions, audit atomicity, directory navigation and query cost            |
| 16        | 1–9              | Production comparison, restore timing, experimental cleanup and release decision       |

For each version-specific case in the
[release exercises](02-technology-stack.md#release-exercises-by-minor-version), record its result on
the milestone that owns that screen. Include motion in all affected navigation and interaction
checks. Keep one implementation sequence.

Apply each exercise where its screen first appears. The step numbers index topics across milestones.
Record the installed version, release status, evidence and fallback in the milestone review. Follow
the [framework policy](02-technology-stack.md) when release notes and examples differ.

### 1. configuration, routing and Proxy

The [scaffold config](../next.config.ts) is deliberately empty. Compare Proxy and locale routing
with the reference when adding them again. Apply these targets at the relevant milestone.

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
  [Turbopack's default cache cleanup](https://nextjs.org/blog/next-16-5). At step 1.7 enable the experimental
  [Rust compiler](https://nextjs.org/docs/app/api-reference/config/next-config-js/turbopackRustReactCompiler)
  with `reactCompiler: true` and `experimental.turbopackRustReactCompiler: true`. Test typed links then. Add localized 404 flags at milestone 6.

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

After the first baseline, measure the Rust compiler. Use the [measurement procedure](skills.md#performance-review)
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

## Reset evidence

### Scaffold

The source template is the empty App Router project from the same patch as the comparison build.
Run the matching [CLI](https://nextjs.org/docs/app/api-reference/cli/create-next-app) only in an
empty disposable folder when reproducing this lesson. A normal checkout only needs `npm ci`.
Do not rerun the generator on top of a repo with a skill lock and working rules.

```sh
npx create-next-app@16.5.3 next-starter --typescript --app --src-dir --use-npm --import-alias "@/*" --empty --no-tailwind --no-linter --no-react-compiler --no-cache-components --no-agents-md --no-agent-feedback --disable-git --skip-install --yes
```

- Used the generated root and layout, unmodified Next config and template TypeScript settings.
  Next generated the environment declaration and route helpers. Root page props are omitted.
  Runtime packages are Next.js 16.5.3, React 19.3.1 and React DOM 19.3.1.
- Kept Node 26.15.1, npm policy, loopback binding, TS 7.1.2, current React and Node declarations,
  Biome and the staged-file guard to preserve developer tooling. The scaffold uses the generated
  strict baseline. The compiler flags, typed routes, declarations for catalogs and strictness probes
  are later exercises. Keep builds and link checks in CI when replacing tooling.
- The first nested build discovered the outer lock. A staging-only root override verified the
  template in isolation. That override is absent from the active branch. A clean installation used
  the freshly resolved lock. The old application dependencies are absent from it.
- The local app serves `/`. Next dev reported no compilation or browser issues. A Chromium visit
  showed one main containing the template greeting. React inspection showed the server layout and
  home. The production build prerendered the root. These are smoke checks only.
- For a first size comparison, loopback requests without compression returned 11,012 HTML bytes
  at the reference `/en` and 4,759 at the empty template `/`. This difference includes removal
  of the entire UI, locale and nonce setup. It does not measure a compiler speedup.
- Reintroduce user-facing tests with each UI change. The original keyboard, catalog, HTTP, motion
  and recovery matrix stays on the reference branch until corresponding screens exist.

### Clean checkout

A disposable export of the staged tree ran outside the repo with no private environment files, build
output, skills or existing dependencies. `npm ci --offline --ignore-scripts` restored the lock from
local cache. `npm run check` passed Biome, route generation, TypeScript and the staged-content test.
`npm run build` prerendered the home. The single hook test covers repository tooling only.

Production returned 200 for `/` with the template greeting inside `main` in the initial HTML, and 404
for `/missing`, `/en`, `/he` and the retired session URL. Chromium showed the same greeting after
hydration and reported no errors. These results are local to `rebuild/from-zero`. They describe the new
scaffold. The earlier browser suite measures the comparison build at `49db100`.

## Evidence checklist for the first review

**Rebuild preparation.** The local reference is at 49db100. The owner chose the new build order. All
21 pinned skill files are present. The two unpinned Better Auth guides are outside skill discovery.
The owner requested the reset. The [walkthroughs](00-walkthroughs.md) cover the design review.

### Reference app

- [x] Save the stripped app and its documentation locally at `reference/stripped-starter`.
- [x] Preserve the local error boundary edits and reference layout. The retired session endpoint
      returns 404. The reference passed the build, 10 unit and catalog tests and 112 browser and
      HTTP cases. These results belong only to the reference revision.
- [x] Verify the retained skill pins against the installed local directories. Keep the roadmap and
      learning plan on the working branch.
- [x] Record an initial HTML measurement in [the scaffold evidence](#reset-evidence).
- [ ] Compare screen-reader behavior manually when the first semantic controls return.

### Rebuild

- [x] Trace 0A–0E on paper, including conflict and rollback outcomes.
- [x] Record the instruction to proceed to the clean scaffold after the review.
- [x] Smoke-test the new root with type generation, lint, the hook test and browser inspection.
- [x] Rehearse the locked installation, checks, production build and HTTP checks in isolation.
- [ ] Complete the TypeScript probes, Biome review and compiler comparison before milestone 2.
- [ ] Record the production accessibility review at milestone 7.
