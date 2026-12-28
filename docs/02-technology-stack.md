# Technology stack

## Application

| Choice                                                                                  | Purpose                                                                                   |
| --------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------- |
| [Node.js LTS](https://nodejs.org/en/about/previous-releases)                            | Server runtime                                                                            |
| [Next.js App Router](https://nextjs.org/docs/app/getting-started/project-structure)     | Full-stack routing and rendering                                                          |
| [React](https://react.dev/) and [TypeScript](https://www.typescriptlang.org/docs/)      | Components and typed application code                                                     |
| Native HTML                                                                             | Accessible, unstyled controls. Leave styling and component libraries to each application. |
| [next-intl](https://next-intl.dev/docs/getting-started/app-router)                      | Localized messages                                                                        |
| [Zod](https://zod.dev/)                                                                 | Runtime validation of inputs and configuration                                            |
| [server-only](https://nextjs.org/docs/app/getting-started/server-and-client-components) | Guard private server modules against client imports                                       |
| [Database stack](03-database.md)                                                        | Persistence and migrations                                                                |
| [Authentication stack](04-authentication.md)                                            | Passwordless sign-in and sessions                                                         |

## Development

Use Node.js `>=26.15.1 <27`. The [local and CI version](../.node-version) is 26.15.1.

- Use pnpm for a single application. Pin the selected version in the
  [packageManager field](https://pnpm.io/package_json) of `package.json`. Commit `pnpm-lock.yaml`.
  Use caret ranges for stable dependencies and development tools. Keep documented release-candidate
  exceptions [pinned together](03-database.md#compatibility). Apply the eight-hour minimum release
  age in [pnpm settings](../pnpm-workspace.yaml). Use
  [`pnpm install --frozen-lockfile`](https://pnpm.io/cli/install) in CI.
- Use [Biome](https://biomejs.dev/installation/quick-start/) for formatting and linting.
- Use [Playwright](https://playwright.dev/docs/intro) for browser tests.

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

Run `pnpm typecheck` after editing [messages](../messages/en.json) to regenerate the ignored
[typed message arguments](https://next-intl.dev/docs/workflows/typescript#messages-arguments). The
[workspace settings](../.vscode/settings.json) apply Biome formatting and code actions on save. The
same [configuration](../biome.json) governs command-line checks.

## Coding conventions

- Use kebab-case for files and directories, camelCase for functions and variables, and PascalCase
  for components and types. Preserve framework-required filenames.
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

## Version 1 dependency baseline

| Purpose            | Selected versions                                                                           |
| ------------------ | ------------------------------------------------------------------------------------------- |
| Toolchain          | [Node.js](https://nodejs.org/en/about/previous-releases) 26.15.1 LTS, pnpm 12.31.0          |
| Web                | `next` 16.5.3, `react` and `react-dom` 19.3.1                                               |
| Application        | `next-intl` 4.17.5, `zod` 4.6.7, `server-only` 0.0.1                                        |
| Authentication     | `better-auth`, `@better-auth/drizzle-adapter` and the `auth` CLI 1.7.32                     |
| Database           | [PostgreSQL](https://www.postgresql.org/support/versioning/) 19, latest supported patch     |
| ORM and migrations | `drizzle-orm` and `drizzle-kit` 1.0.0-rc.6, pinned together                                 |
| Types              | `typescript` 7.1.2, `@types/node` 26.6.12, `@types/react` 19.3.4, `@types/react-dom` 19.3.0 |
| Documentation      | `markdownlint-cli2` 0.25.0, `cspell` 10.7.0                                                 |
| Quality            | `@biomejs/biome` 2.6.12, `@playwright/test` 1.66.1                                          |

Use the [npm registry](https://registry.npmjs.org/) manifests as the package reference. The selected
direct packages use MIT or Apache-2.0 licensing. Keep the CLI, migration generator, types and
quality tools in development dependencies. Check the resolved dependency tree and
[platform compatibility](05-delivery.md) during setup.
