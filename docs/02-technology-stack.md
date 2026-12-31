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
  [linked provider lookup](../src/app/[locale]/account/page.tsx) both catch failures from helpers
  that read `headers()` internally. Verify that a failed save preserves the draft and a failed
  provider lookup leaves the rest of the account page usable.

## Dependencies

See [package.json](../package.json) for direct dependencies and the [lockfile](../package-lock.json)
for resolved versions. Check compatibility and advisories before upgrades.
