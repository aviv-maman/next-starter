# Technology stack

Use the Next.js App Router with React, strict TypeScript and unstyled HTML. Use next-intl for
translations and Zod for runtime validation. Keep private modules behind `server-only`.

The starter uses Turbopack with the experimental
[Rust React Compiler](https://nextjs.org/docs/app/api-reference/config/next-config-js/turbopackRustReactCompiler).
Next.js advises against production use of this option and rejects it with webpack. To opt out or
switch to webpack, remove both `reactCompiler` and `experimental.turbopackRustReactCompiler` from
[next.config.ts](../next.config.ts) and rebuild.

Use [Node.js](../.node-version) for the application and tests. Use the bundled npm version. Commit
[package-lock.json](../package-lock.json) and run `npm ci` for a clean install. Keep stable caret
ranges and [pair Drizzle versions](03-database.md#compatibility).

The [npm configuration](../.npmrc) sets a six-hour minimum age for newly resolved releases and
disables automatic install scripts. Run `npm install` when changing dependencies. Review peer
warnings and the lockfile diff. Explicit commands such as `npm run build` still run.

Use a single strict TypeScript configuration with `@/*` mapped to `src/*`. Use TypeScript for type
checking and lightweight automated pre-commit checks. Enforce supported formatting, lint, import and
assist rules through [Biome](https://biomejs.dev/reference/configuration/). Review remaining style
preferences during code review. Skip custom convention checkers initially.

Use the [ES2026 compiler settings](../tsconfig.json),
[typed routes](https://nextjs.org/docs/app/api-reference/config/next-config-js/typedRoutes) and
`experimental.strictRouteTypes`. Let Next.js select the active route types through `next-env.d.ts`.
Keep the [JSX type declaration](../src/next-routes.d.ts) while generated links and forms reference
global `JSX.Element`. On Next.js upgrades, check whether this declaration is still needed and review
both Next.js [skill pins](skills.md) against the installed release. Use relative `.ts` imports in
[Node-run files](https://nodejs.org/api/typescript.html) because the application alias depends on
the bundler.

Run `npm run typecheck` after editing [page](../messages/en.json) or
[shared](../messages/en-shared.json) translations to regenerate the ignored
[typed message arguments](https://next-intl.dev/docs/workflows/typescript#messages-arguments). The
[workspace settings](../.vscode/settings.json) apply Biome formatting and code actions on save. The
same [configuration](../biome.json) governs command-line checks.

## Review experimental features on upgrades

When upgrading a dependency, compare this list with [the configuration](../next.config.ts), source
imports, installed guides and upstream release notes. Migrate to the supported stable API when
available. Remove redundant flags and workarounds once the defaults preserve the intended behavior.
If an API disappears, revisit the original need before replacing it. Update this list and run the
[verification checks](05-delivery.md#verification) with each migration.

- **Account errors.** Next.js marks [`unstable_rethrow`][rethrow] unstable and advises against
  production use. Recheck [server-side error handling](#server-side-error-handling) when upgrading
  Next.js. Migrate both account handlers together if a stable equivalent becomes available.
- **Routing.** Recheck `globalNotFound` against the
  [404 checks](01-architecture.md#language-and-navigation) and `strictRouteTypes` against the typed
  links and JSX declaration above. Review the
  [global fallback](https://nextjs.org/docs/app/api-reference/file-conventions/not-found) separately
  from route-level `notFound()`.
- **Compiler and translations.** Recheck `turbopackRustReactCompiler` with a production build and
  next-intl's `createMessagesDeclaration` with a clean type check of message arguments.
- **Development tools.** Check [`agentFeedback`][feedback] and [`agentUpgrade`][upgrade]. Keep
  feedback disabled and preserve security upgrade reminders.
- **Database.** Review the separate [Drizzle release candidate pins](03-database.md#compatibility)
  together when upgrading the ORM and migration tools.

[rethrow]: https://nextjs.org/docs/app/api-reference/functions/unstable_rethrow
[feedback]: https://nextjs.org/docs/app/api-reference/config/next-config-js/agentFeedback
[upgrade]: https://nextjs.org/docs/app/api-reference/config/next-config-js/agentUpgrade

## Coding conventions

- Use kebab-case for files and directories and PascalCase for components and types. Preserve
  framework-required names.
- Use `UPPER_SNAKE_CASE` for module-level constants intended to stay fixed, such as `IMAGE_HOSTS`.
  Use camelCase for functions, local variables, runtime values and mutable collections, even when
  declared with `const`.
- Use direct named React imports in one declaration per module. Keep file directives together with
  no blank line before imports. Leave one blank line after the import block.
- Declare components at module scope, with one primary component per file. Use named arrow functions
  typed with `FC` where appropriate and readonly props such as
  `type ProfileProps = Readonly<{ name: string }>`. Use default function declarations with names
  ending in `Page` for pages.
- Give named functions explicit return types. Prefer local arrow handlers named `handle…` returning
  `void` or `Promise<void>`. Use custom hooks for context consumers.
- Keep functions in the narrowest sensible scope. Extract helpers when that improves readability or
  enables reuse. Short callbacks can stay local.
- Leave a blank line before a standalone return when another statement precedes it in the same
  block. Separate standalone effects from surrounding statements with one blank line on each side.
  Keep related comments with the statement.
- Use two spaces, double quotes, semicolons, 100-character lines and LF line endings.

### Server reads and writes

- **Repeated reads in one render.** When a page, layout or [`generateMetadata`][metadata] needs the
  same data, first check whether Next.js already deduplicates the identical GET `fetch`. For
  database or library reads, share one module-level [React `cache()`][cache] wrapper. Pass
  primitives or the same object reference. Two freshly created objects with equal fields miss the
  cache. See the [admin lookups](../src/features/admin/users.ts) and
  [session read](../src/features/auth/session.ts).
- **Check the lifetime.** React shares the result or thrown error for matching calls during a Server
  Component render. Skip the wrapper for a single read, a write or a read that needs fresh data
  after a write. Recheck the need when removing a caller.
- **Caching across requests.** Next.js [`use cache`][persistent] requires `cacheComponents`, which
  this starter leaves disabled because scripts in a prerendered shell cannot receive the
  [per-request CSP nonce](07-security.md#script-restrictions). Define what can be shared, for how
  long and how it expires. Keep sessions, permission decisions and private account data out of
  caches shared across requests.
- **Independent reads.** Check access before loading protected data. Use `Promise.all` when the
  reads are independent and the page needs every result. Handle an optional lookup failure in its
  own section so the rest of the page stays usable.
- **Streaming.** Before adding `loading.tsx` or `Suspense`, identify checks that must set the
  [HTTP status][streaming]. Run them before a fallback can start the response. For example, verify a
  missing admin user returns HTTP 404 as well as the localized missing-page title.
- **Mutations.** [Authorize each action][security] using the current session and validate its
  inputs. After a successful write, identify affected pages. Use [`revalidatePath`][revalidate] with
  a concrete localized URL for one page or a route pattern and `"page"` for all matches.
  [`router.refresh()`][refresh] requests a new render of the current route but leaves server caches
  intact. Verify the next request sees the change and a second account sees only its data.
- **Deferred work.** Use [`after()`][after] for best-effort work such as
  [notification delivery](04-authentication.md#security-notifications). It can run even after a
  failed response. Schedule success notifications only after the write succeeds. Keep required audit
  writes in the transaction.

[metadata]: https://nextjs.org/docs/app/api-reference/functions/generate-metadata
[cache]: https://react.dev/reference/react/cache
[persistent]: https://nextjs.org/docs/app/api-reference/directives/use-cache
[streaming]: https://nextjs.org/docs/app/api-reference/file-conventions/loading#status-codes
[security]: https://nextjs.org/docs/app/guides/data-security
[revalidate]: https://nextjs.org/docs/app/api-reference/functions/revalidatePath
[refresh]: https://nextjs.org/docs/app/api-reference/functions/use-router
[after]: https://nextjs.org/docs/app/api-reference/functions/after

### Client state and forms

- **Who owns the value?** Load initial page data in Server Components. Pass only the data needed for
  interaction to Client Components. Derive values during render where possible. Keep editable state
  with its nearest owner. Start with props and consider context when distant components share the
  same state. See the [state examples](learning/react-state-and-sessions.md#a-quick-way-to-choose).
- **Can it change independently of React?** Prefer CSS for visual media queries. For JavaScript,
  reuse the library's subscription hook or use [`useSyncExternalStore`][store] for a subscribable
  source. Match the server snapshot during hydration. Saving a choice in a cookie alone requires no
  subscription.
- **What triggers the work?** Handle user actions in event handlers. Use [effects][effects] to
  synchronize with external systems, including focus and subscriptions, and clean up listeners. With
  the [React Compiler][compiler] enabled, add manual memoization only for a demonstrated performance
  or identity requirement.
- **Does the UI need the current input on every edit?** Use a controlled field when it does.
  Otherwise start with a named native field and `FormData`. For pending and error feedback, reuse
  the form action's state. Check focus and draft preservation after a rejected submission. See the
  [display-name form](../src/app/[locale]/account/display-name-form.tsx).

[store]: https://react.dev/reference/react/useSyncExternalStore
[effects]: https://react.dev/learn/you-might-not-need-an-effect
[compiler]: https://react.dev/learn/react-compiler/introduction

### Server-side error handling

When adding or reviewing `try/catch` or `.catch()`, trace the calls inside it. Recheck callers when
a helper starts using `redirect()`, `permanentRedirect()`, `notFound()` or request APIs such as
`headers()` and `cookies()`. Next.js can throw internal signals for navigation or prerendering.

- Keep framework calls outside the catch when practical. A catch limited to a database query needs
  no Next.js helper.
- If the handler can receive both framework signals and application errors, call
  [`unstable_rethrow(error)`][rethrow] from `next/navigation` first, before logging, translating or
  returning a fallback. Put required cleanup in `finally`.
- Verify both outcomes. Next.js should handle the signal without a failure log, and an ordinary
  failure should still trigger the intended recovery. The
  [display-name action](../src/app/[locale]/account/actions.ts) and
  [linked provider lookup](../src/app/[locale]/account/sign-in-methods.tsx) both catch failures from
  helpers that read `headers()` internally. Verify that a failed save preserves the draft and a
  failed provider lookup leaves the rest of the account page usable.

## Dependencies

See [package.json](../package.json) for direct dependencies and the [lockfile](../package-lock.json)
for resolved versions. Check compatibility and advisories before upgrades.
