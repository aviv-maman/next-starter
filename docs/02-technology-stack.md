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

## Dependencies

See [package.json](../package.json) for direct dependencies and the [lockfile](../package-lock.json)
for resolved versions. Check compatibility and advisories before upgrades.
