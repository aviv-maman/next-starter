# Framework and coding conventions

## Runtime baseline

The scaffold lock resolves Next.js 16.5.3, React and React DOM 19.3.1, and TypeScript 7.1.2.

Use the exact [lockfile](../package-lock.json) with the pinned Node version. Inspect installed
guides under `node_modules/next/dist/docs/app/` before editing. Keep public imports and generated
types. Compare the official [Next.js blog](https://nextjs.org/blog) and
[React releases](https://react.dev/versions) at each upgrade, including minor releases and patches.
Read the status banner, version history and replacements for each API. Keep npm as the package
manager.

## Framework choices

Use [the release exercises](#release-exercises-by-minor-version) for a use case and evidence per
version.

[next.config.ts](../next.config.ts) enables `typedRoutes` for links and experimental
`strictRouteTypes` for page contracts. The
[Rust React Compiler](https://nextjs.org/docs/app/api-reference/config/next-config-js/turbopackRustReactCompiler)
requires Turbopack and both `reactCompiler` and `experimental.turbopackRustReactCompiler`. Keep
upgrade reminders scoped to security and feedback prompts disabled.

On Next.js 16.5.3, the plain and configured production builds both prerendered `/` and
`/_not-found`. Both produced 571,291 bytes of JavaScript in `.next/static/chunks` and 8,810 in
`.next/server/app`. These are raw file totals for the empty scaffold. The configured banner listed
`strictRouteTypes` and `turbopackRustReactCompiler`. A disposable `Link` rejected `/missing`
(TS2322) and accepted `/`. Compare again with interactive components.

The experimental `globalNotFound` flag provides a localized document for unmatched paths. Keep cache
and prefetch variants in separate learning builds. See the [forbidden exercise](learning/tasks.md)
for the experimental route boundary.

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
- In `page.tsx`, type the page parameter with Next.js's generated
  [`PageProps`](https://nextjs.org/docs/app/api-reference/file-conventions/page#pageprops-helper)
  using the route literal, for example `{ params }: PageProps<"/[locale]">`. The helper is global.
  Omit the parameter when the page reads neither `params` nor `searchParams`.
- Give named functions explicit return types. Prefer local arrow handlers named `handle…` returning
  `void` or `Promise<void>`. Use custom hooks for context consumers.
- Keep functions in the narrowest sensible scope. Extract helpers when that improves readability or
  enables reuse. Short callbacks can stay local.
- Leave a blank line before a standalone return when another statement precedes it in the same
  block. Separate standalone effects from surrounding statements with one blank line on each side.
  Keep related comments with the statement.
- Use two spaces, double quotes, semicolons, 100-character lines and LF line endings.

## Server reads and writes

- Prefer async Server Components. Await `params`, `searchParams`, `cookies()` and `headers()` before
  reading their values. Use generated `LayoutProps` for route parameters and slots. Use readonly
  children for the directly reused root layout. Declare the error props locally with unknown for
  thrown values and the installed recovery callback. Avoid private framework imports.
- Start independent reads together. Use React `cache` for repeated reads in one render. Use Suspense
  near slow independent content. Check identity, ownership and availability before streaming
  anything whose failure must set the initial HTTP status. Keep metadata and visible content
  consistent.
- Use server-only modules for private reads. Treat every Server Action as a public entry point.
  Project safe fields. Validate input, commit, then refresh only the affected data. Use updateTag
  for immediate tagged read-your-own-writes inside an action and revalidateTag with a stale-while-
  revalidate profile for shared public data that can lag. Scope revalidatePath narrowly. No shared
  caches for private results. Avoid invalidating the whole layout for a single edit.
- Keep Proxy for URL handling and nonces. Use Route Handlers for external protocols and explicit
  HTTP semantics. Keep render functions free of effects such as email, writes and cookie rotation.

## Client state and forms

Keep interactive islands small. A Client Component can take server-rendered children. Send localized
labels instead of full catalogs. Prefer native forms and React Actions. Derive filtered values
during render. Keep user events in handlers. Use effects for synchronization with external systems
and clean up listeners. Use useSyncExternalStore for shared browser signals with a consistent server
snapshot. Use refs for focus and request identity. Measure before hand-memoizing compiler-managed
UI. See [forms](learning/forms.md) and [state boundaries](learning/react-state-and-sessions.md).

## Server-side error handling

Return typed localized issues for expected rejection. For an unexpected exception let the closest
boundary handle it. Put redirects, notFound and experimental forbidden calls outside broad catches.
If a server catch can receive framework control flow, call
[unstable_rethrow](https://nextjs.org/docs/app/api-reference/functions/unstable_rethrow) first
before translating a known error. Apply the same rule to helpers. Prefer catching just the fallible
operation. Never convert a redirect into a generic save failure.

## Dependencies

Use [package.json](../package.json) for the selected dependencies. Use `next-intl` for localization,
`server-only` at server boundaries and Zod for runtime settings. Planned dependencies include
Drizzle ORM and Kit for storage and migrations, and Nodemailer for delivery. Use Playwright with
`@axe-core/playwright` for browser and accessibility checks. Never import from internal framework
declarations to avoid a small local type.

## Foundation review examples

The [root layout](../src/app/[locale]/layout.tsx) accepts `children` for reuse by the global 404.
The [request configuration](../src/i18n/request.ts) validates the locale. Use generated `PageProps`
when a page needs route parameters. The English [catalog](../messages/en.json) supplies message
types through [next-intl augmentation](../src/i18n/types.d.ts). The same declaration checks
[format names](../src/i18n/formats.ts). Use `utcTimestamp` when a timestamp must stay in UTC
regardless of the display time zone.

For the error boundary use the localized retry control in both route and global files. The
[error contract](https://nextjs.org/docs/app/api-reference/file-conventions/error) is a thrown value
and recovery callback. Type unknown values safely and declare the callback the component uses. Keep
the unused error property in the public signature without destructuring it.

[tsconfig.json](../tsconfig.json) uses the saved ES2026 configuration with `strict`,
`exactOptionalPropertyTypes` and `noUncheckedIndexedAccess`. Run `npm run typecheck` to generate
route types before checking the project. Biome remains the staged formatting and lint gate. Verify
the generated route types after a clean install.

## Release exercises by minor version

Use the following cases to make the version review reproducible. The [roadmap](09-roadmap.md)
defines which screen owns each exercise. No dependency changes are needed for the review.

| Version                                                        | Exercise                                                                                                                       | Outcome to record                                                                                |
| -------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------ |
| [19.0](https://react.dev/blog/2024/12/05/react-19)             | Submit with and without hydration, compare Actions and a manual transition, pass a ref as a prop, reset a successful creation. | HTML form contract, form status and the rejected draft.                                          |
| [19.1](https://github.com/facebook/react/releases/tag/v19.1.0) | Inspect captureOwnerStack in the synthetic error fixture.                                                                      | Development-only ownership information stays out of client alerts.                               |
| [19.2](https://react.dev/blog/2025/10/01/react-19-2)           | Hide an editor with Activity, inspect subscriptions with useEffectEvent and trace a second activation in Performance Tracks.   | Preserved text and no active listener while hidden.                                              |
| [19.3](https://react.dev/blog/2026/09/09/react-19-3)           | Combine transitions, Fragment refs and a browser-only time-zone suggestion.                                                    | Restore focus with a Fragment handle and compare device suggestion with explicit account choice. |
| [16.0](https://nextjs.org/blog/next-16)                        | Trace a localized visit through Proxy and async request APIs. Compare tag expiry and stale reads on the sample help text.      | Correct alternate links and immediate versus eventual consistency.                               |
| [16.1](https://nextjs.org/blog/next-16-1)                      | Measure first and second development builds and inspect one heavy client import with the Turbopack analyzer.                   | Separate persisted build state from browser caching.                                             |
| [16.2](https://nextjs.org/blog/next-16-2)                      | Inspect a deliberate hydration mismatch in a fixture and trace one action using synthetic input.                               | Fix the mismatched snapshot and verify that development logs contain only synthetic inputs.      |
| [16.3](https://nextjs.org/blog/next-16-3)                      | Inspect the root locale, DevTools navigation timeline, route errors and experimental Rust compilation.                         | Identify the exact boundary that delays usable controls and compare compiler output.             |
| [16.4](https://nextjs.org/blog/next-16-4)                      | Measure lazy server HMR and the shared runtime with a small editor import.                                                     | Distinguish dev refresh cost from production transfer.                                           |
| [16.5](https://nextjs.org/blog/next-16-5)                      | Compare default Link behavior with `prefetch="navigation"`, build-time bundle reports and Request Insights on the sample list. | Record request count before activation, link-to-content time and bytes. Keep traces local.       |

### Release policy

- **Baseline** — record the default TypeScript App Router build first. Adopt the compiler and route
  flags in their named setup steps, then verify behavior and measurements against this control.
- **Product** — use Server Actions for user mutations and React motion on list, account and
  directory flows. Stable APIs can still require browser fallbacks. ViewTransition needs no extra
  App Router experiment on this baseline. Use Fragment refs where a group needs focus without
  another wrapper.
- **Learning only** — forbidden, offline handling, custom boundary comparisons, navigation
  interruption, cache and prefetch variants use disposable fixtures. Capture their status from the
  installed guide on each run. Do not promote a flag by copying an example. An upstream deprecation
  retires the old exercise and the same scenario moves to its documented successor.
- **Outside the build** — Go Proxy and Go handlers do not serve the TypeScript learning goal. Remote
  cache reuse cannot hold user data. Run upgrades on a feature branch with release notes and a
  reversible lockfile diff. Keep telemetry, diagnostic sources and synthetic logs local.
