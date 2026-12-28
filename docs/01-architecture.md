# Architecture

## Application boundary

Use one full-stack Next.js App Router application running on Node.js. Keep the UI, server-side
application logic and authentication in one deployment. Connect to PostgreSQL from server code. This
keeps the starter easy to run locally and self-host without a second API service.

For example, an account settings page can read the signed-in user's profile directly on the server.
When saving changes, check permissions again and use the verified session to identify the account.

- Use [Server Components](https://nextjs.org/docs/app/getting-started/server-and-client-components)
  for server-rendered reads. Put interactive behavior in Client Components where needed.
- Use [server-side authorization](https://nextjs.org/docs/app/guides/authentication) near the data
  being accessed. Keep database connections and private configuration behind `server-only`.
- Use [Route Handlers](https://nextjs.org/docs/app/guides/backend-for-frontend) for HTTP endpoints
  such as the Better Auth integration. Avoid internal HTTP requests for ordinary server-side reads.

The [root layout](../src/app/layout.tsx) renders
[NextIntlClientProvider](https://next-intl.dev/docs/usage/configuration#nextintlclientprovider) on
the server. Inside it, [Providers](../src/app/providers.tsx) is a Client Component that returns its
children unchanged. Keep this starter file for shared client-side providers.

Keep translated default titles and the child page title template in the root layout. The
[missing page](../src/app/not-found.tsx) links home. The [page error](../src/app/error.tsx) uses the
layout's translations. The [global error](../src/app/global-error.tsx) supplies its own document and
English messages if the layout fails. Keep diagnostics out of both
[error boundaries](https://nextjs.org/docs/app/api-reference/file-conventions/error).

Prefer native controls with visible names, a main landmark and one page heading. Add a skip link
when repeated navigation precedes the main content. Use
[ARIA](https://www.w3.org/WAI/ARIA/apg/practices/read-me-first/) when native semantics need
additional information.

Keep the missing page's explicit `tabIndex={0}` while WebKit skips its home link without it. Recheck
in Safari with both keyboard navigation settings. Test focus after navigation and retry.

After a retry, [RetryPanel](../src/app/retry-panel.tsx) waits 100 ms before focusing the recovered
main heading. It moves focus only if the page is visible, the URL is unchanged, focus remains on the
document and there is no new
[route announcement](https://nextjs.org/docs/architecture/accessibility). This is a best-effort
fallback. A later alert can still cause a second spoken announcement. Recheck the announcer's shadow
DOM and timing when upgrading Next.js.

Before introducing forms, verify labels, associated errors, first invalid field focus and
[accessible feedback](https://www.w3.org/WAI/tutorials/forms/notifications/).

## Organization

Use a single Next.js application. Keep route-specific code
[beside its route](https://nextjs.org/docs/app/getting-started/project-structure). Extract reusable
business logic into features. Create directories only when needed.

| Path                        | Responsibility                                                         |
| --------------------------- | ---------------------------------------------------------------------- |
| `src/app/`                  | Application setup, global providers, layouts, pages and Route Handlers |
| `src/components/`           | Reusable UI components shared across features                          |
| `src/features/`             | Feature-specific components, hooks, providers and logic                |
| `src/features/auth/`        | Authentication UI and feature logic                                    |
| `src/db/`, `src/db/schema/` | Database connection and schema definitions                             |
| `src/i18n/`, `messages/`    | Localization configuration and translations                            |
| `src/lib/`                  | Shared utilities and integrations                                      |
| `src/env.ts`                | Centralized Zod environment validation                                 |
| `drizzle/`                  | SQL migrations                                                         |
| `scripts/`                  | Operator and development commands                                      |
| `tests/e2e/`                | Playwright browser tests                                               |
| `docs/`                     | Project documentation                                                  |

Keep `.env.example`, `AGENTS.md`, `biome.json`, `drizzle.config.ts`, `next.config.ts`,
`package.json`, `playwright.config.ts` and `tsconfig.json` at the repository root. Avoid mandatory
service and repository layers for every operation.

## Deployment

Plan for [self-hosting](https://nextjs.org/docs/app/guides/self-hosting) with a separate PostgreSQL
service. One application deployment can run alongside the database on the same machine. Measure real
workloads, including database queries and connection usage, before adding workers, caches or
additional services. A future separate-backend starter is outside this version.
