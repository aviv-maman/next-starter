# Architecture

## Running scaffold

Open [the root page](../src/app/page.tsx). Next.js renders the root Server Component through
[the document layout](../src/app/layout.tsx). The layout owns the English language attribute and
static metadata. The page consumes no props and imports no client dependencies. There is no Proxy,
locale redirect, preference read, database access or application API. Next.js supplies its default
missing-page behavior. The production build prerenders the home page.

The remaining sections specify the target. Compare the earlier version on `reference/stripped-starter`
when learning the following flow. Introduce it in [roadmap order](09-roadmap.md#milestones).

## Bilingual request flow for milestones 2 to 7

1. Proxy selects the URL prefix and forwards the path language for global error recovery. An
   explicit prefix wins over language preference, browser settings and English fallback. Use the
   supported route list for pages. Leave static files and API paths outside language redirects.
2. The next-intl request configuration validates the root language and imports the matching catalog.
   Fill missing translations from English before formatting. Keep shared recovery labels small.
3. The locale layout renders language and direction. Start with server-translated copy. Introduce
   the language switcher with repeated query keys and fragment preservation. The skip link, menu
   and document attributes arrive at their own milestone. Limit client catalogs to their consumers.
4. Recover from a route failure using the nearest provider. A document-level failure can happen before
   that provider exists. Use plain shared labels with a safe default. A global missing page can call
   the children-only root layout. Check focus and script nonces on each fallback.

## Target application

Build a reusable Next.js App Router starter with a removable private task example. Use one Node
process per replica, one PostgreSQL database and one scheduled Node worker for mail and expiry. Use
npm, strict TypeScript, Biome, React Server Components, next-intl and Astryx. Keep native HTML
semantics under the UI. Use Drizzle with node-postgres, checked-in SQL migrations and Zod at
untrusted boundaries. Keep the database and worker out of the foundation until their milestones.

| Entry                                                                         | Responsibility                                                       | Server boundary                                     |
| ----------------------------------------------------------------------------- | -------------------------------------------------------------------- | --------------------------------------------------- |
| `/[locale]`                                                                   | Public home and language choice                                      | Public even after sign-in                           |
| `/[locale]/sign-in` and `/recover` under the locale                           | Choose GitHub, Google or email code, complete challenges             | Pending request grants no private access            |
| `/[locale]/tasks`                                                             | One list, add, complete, reopen and delete                           | Active session and owner on each query              |
| `/[locale]/tasks/[taskId]`                                                    | Read and edit a single task, support direct links                    | Missing or foreign rows return the same 404         |
| `/[locale]/account` and its `security`, `activity` and `preferences` children | Profile, email, connections, sessions, factors, history and defaults | Current user only, fresh proof for sensitive writes |
| `/[locale]/admin` and `/[locale]/admin/[userId]`                              | Directory, invitations, bans and session revocation                  | Explicit admin capability at read and write time    |
| `/api/auth/callback/[provider]`                                               | GitHub and Google redirects only                                     | Allowlisted provider and bound request              |
| `/api/csp-report`                                                             | Receive bounded browser reports                                      | No identity or user-controlled log fields           |

Use localized links for pages. Return to the requested internal task URL after sign-in, defaulting
to the locale's task list. Use an allowlisted route plus validated parameters for this destination.
Keep auth redirects outside locale rewriting. Keep the header, locale selection and accessibility
provider independent of tasks. No team, project, shared-list or list-management layer.

## Ownership and dependencies

- `src/app` owns Next.js conventions, metadata and composition. Keep layouts thin. Use a Server
  Component for each read and a Server Action per form intent. Use Route Handlers for protocol
  endpoints. No internal HTTP round trips to render a page.
- `src/features/<feature>` owns UI, input schemas, actions and domain policies. Separate account,
  sign-in, preference, admin and task features. Shared controls belong under `src/components` once a
  second screen needs them. Hooks stay in `src/hooks`. Keep locale logic under `src/i18n`.
- `src/db` will own server-only schema, pooled connections, migrations and owner-scoped queries. A
  feature service starts one transaction and passes its handle to every participating query. Return
  explicit display fields. Client Components never import database or provider modules.
- Authorization belongs next to the read or mutation. Proxy handles routing and headers. Layouts can
  stay mounted. Neither grants access. No shared cache for identity, private tasks or admin data.
  Store no user identity in client context as proof of access.
- The worker claims committed outbox rows and expires records in batches. Mail and external provider
  calls run outside database locks. No external analytics by default.

## A task edit from browser to database

1. The page reads the current session and the owned task. Pass the title, revision and non-secret
   session reference to a small form. Keep the draft local to this user and task.
2. The action reads the current session again, compares the reference, validates the form and
   updates only the owned row at the expected revision. Return localized field issues on rejection.
3. On success refresh the list and detail from the committed result. On conflict keep the draft and
   show the current title. A different user signing in clears the previous draft before display.
4. Check direct requests, two concurrent tabs, back navigation, Hebrew and a lost response. See
   [the database contract](03-database.md) and [roadmap](09-roadmap.md).

## Reference review

| Area                 | Keep and why                                                                                                                | Regression case                                                                                                                                          |
| -------------------- | --------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Locale layout        | A plain children prop lets the global missing-page entry reuse the layout. Read independent inputs in parallel.             | A localized missing file renders the header, direction and a fresh nonce.                                                                                |
| Catalogs             | Import by supported language, type English declarations and validate both catalogs in tests. Client messages stay narrow.   | Remove a Hebrew accessibility label in a disposable build and verify English fallback remains usable.                                                    |
| Accessibility        | Cookie-backed document attributes prevent a text-size jump. Media subscriptions follow the device.                          | Reject a storage write, then resolve an older read and verify the latest choice stays visible.                                                           |
| Translation recovery | Use provider translation in a segment, plain shared strings with an English fallback at document scope.                     | Inject failures in the layout and page independently. Errors must stay private. Retry returns focus without stealing it from an already focused control. |
| Configuration        | Keep Rust compilation, typed links, the dotted-file rewrite and header policy. The public home needs no service validation. | Check a missing asset, a missing API, the same home twice and the disabled CSP receiver.                                                                 |

### Adding copy

Choose a page namespace for new server content. Add a shared label only when document recovery needs
it. Match keys, tags and interpolation arguments in both languages. Include a catalog test for new
parameters. When adding another locale update the allowlist, loader, display name, direction, shared
recovery catalogs and generated types. Use the
[Hebrew rules](learning/preferences.md#language-review).

## Removing the example

Keep account onboarding destinations in one navigation module. To reuse the starter, remove task
routes, task feature, queries, catalogs, fixtures and links. Point the default destination to
account settings. Use a forward migration after exporting any required data. Prove the remaining
account, language and admin screens still build and run on a fresh database.

## Product walkthrough

The public header keeps Skip, Accessibility and Language in that keyboard order. Private pages add a
Tasks link, an Account link and an admin link for authorized operators. Use a main landmark, one
visible page heading and a local status region. On narrow screens stack actions without moving their
DOM order. Keep recovery and sign-in on ordinary pages with functioning back and cancel links.

1. **Home and entry.** The future home offers Sign in. A returning member goes to Tasks. Present one
   provider button per configured provider, then the inbox form. Show a challenge in place using
   server state and a one-use handle. Preserve direct local destinations through the whole process.
2. **Tasks.** Show a heading, count, add form, All/Active/Completed links, results and Older link.
   Use `?status=active` or `?status=completed` and omit status for All. The creation form stays
   above filters. If a new row falls outside the current filter, announce the save and offer All.
   Display the creation date in the saved zone. Keep the task title, checkbox and Edit and Delete
   controls together. Use the detail route for editing and a confirmation form for deletion.
3. **Account.** The overview has display name, verified contact and a link to activity. Use separate
   routes for preferences and security. Security groups sign-in methods, TOTP, backup material and
   sessions. Place deletion last with its own confirmation. Keep security alerts unconditional.
4. **Admin.** Search and status belong to the directory URL. Return to the same page after
   inspecting a user. Put session revocation and bans on the detail page. Keep invitation history in
   the directory. Only the operator command changes roles.
5. **First run.** Send an invitation from the operator CLI. Confirm the address, issue recovery
   material and land on the empty list. Use the existing public foundation to inspect localization
   before any private data is present.

### Task transport

Use a validated `status` and opaque base64url cursor for the last creation instant and UUID. Reject
unknown status, duplicate control keys and invalid tuples. Limit the query to 31 rows and display
the first 30. Expose the next cursor only when the extra row exists. Always reapply ownership. Keep
title edits on the detail page. The command inputs and safe output are fixed below.

| Intent             | Client input besides the rendering session | Success                                                         |
| ------------------ | ------------------------------------------ | --------------------------------------------------------------- |
| Create             | Creation UUID and title                    | Committed task and a replacement creation ID                    |
| Edit               | ID, revision, title                        | Same ID with updated title and incremented revision             |
| Complete or reopen | ID, revision, requested boolean            | Stored completion instant or null and updated revision          |
| Delete             | ID, revision and explicit confirmation     | Return to the previous filtered list with focus on the next row |

Use typed results for invalid input, stale revision, expired session, missing owner-scoped result
and temporary failure. Include a safe current version only for an existing owner. Return no raw
exception or database error. Refresh after commit. Let unexpected failures reach the route boundary.

## Interface and styling contract

Keep the public home simple until the sample form. Adopt the agreed UI library at the first styled
task screen. Use a single application stylesheet for layer order and shared tokens. Keep feature
selectors near each feature. Avoid a second global reset. Preserve native behavior when the library
wraps a control. Default to system theme and expose Light, Dark and System in the device settings.

- Use the familiar header and a single-column task list. Use a narrow centered reading measure,
  wrapping action groups and logical margins. At 320 CSS pixels a title can wrap between controls.
  Use the direction of the surrounding UI for chrome and isolate mixed-language content.
- Keep ordinary links for navigation and buttons for operations. Display Edit as a link. Use
  checkboxes for completion with a fallback submit button before hydration. Follow destructive
  actions with an explicit confirmation that names the operation. Preserve keyboard paths during
  motion.
- Put filtering and pagination in navigation landmarks with separate accessible names. Distinguish
  the first empty list from no matches and recovery from a failed read. Use a localized clear-filter
  link only for no matches. Move focus to the next row on removal, then the previous row, then Add.
- At the first styled example, audit color contrast for each theme, system overrides, forced colors,
  text spacing, readable font and transition timing. Keep all content and operations available with
  motion disabled and remember browser choices when switching language.
