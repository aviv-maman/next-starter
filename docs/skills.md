# Project skills

Skills are optional development guidance. The application, tests and CI work without them.

## Restore

Review [the lockfile](../skills-lock.json) before using the
[Skills CLI](https://github.com/vercel-labs/skills#lock-file-content-hash). Each entry identifies
the upstream source, commit, path and content hash. Use the reviewed CLI version 1.12.2 in an
isolated environment. From the project root, run `skills install --frozen-lockfile` with
`DISABLE_TELEMETRY=1` and `SKILLS_NO_CONFIG=1`. Preserve LF endings during checkout. Check for
existing local edits first. Verify the lock is unchanged and Git ignores the restored
`.agents/skills/` files. Stop on a hash mismatch.

Review changes to sources, licenses, permissions, scripts and external actions before updating pins.
Use free, project-local skills. Avoid global installs and automatic upgrades. Skill examples grant
no permission to install tools, open personal browser profiles, upload artifacts or change settings.

## Choosing skills

| Task                                | Skills                                                                                |
| ----------------------------------- | ------------------------------------------------------------------------------------- |
| App Router and browser bundle size  | `next-dev-loop`, `next-bundle-optimizer`                                              |
| Components and accessibility        | `vercel-react-best-practices`, `vercel-composition-patterns`, `web-design-guidelines` |
| Browser testing                     | `playwright-cli`                                                                      |
| Runtime and compiler                | `node`, `typescript-project-setup`, `typescript-strict`                               |
| Better Auth, OAuth and sessions     | `better-auth-best-practices`, `better-auth-security-best-practices`                   |
| Secure defaults and database design | `security-best-practices`, `supabase-postgres-best-practices`                         |
| Investigation and review            | `diagnosing-bugs`, `ponytail-review`, `ponytail-audit`                                |
| Agent instructions                  | `writing-for-agents`                                                                  |

Match Better Auth examples to the versions in [package-lock.json](../package-lock.json). For Drizzle
changes, consult the
[adapter guide](https://better-auth.com/docs/adapters/drizzle#drizzle-relations-v2) and follow the
project's [schema and migration workflow](03-database.md#migration-ownership). Apply database advice
to self-hosted PostgreSQL. No hosted service is required.

Check framework examples against the installed Next.js documentation.

## Runtime verification

Start with the project's Playwright tests for the affected flow. For interactive diagnosis, use
[`next-dev-loop`](https://www.skills.sh/vercel/next.js/next-dev-loop) with an authorized local
`next dev` server and existing tools. Check the pinned skill's prerequisites first. Use a disposable
browser context and synthetic data. Keep credentials out of recordings.

- **Does the route compile?** With Turbopack, use the [Next.js MCP tools][mcp] at `/_next/mcp`. Use
  `compile_route` for one route or `get_compilation_issues` across the project. These checks can run
  without loading a page.
- **Does the interaction work?** Reproduce the change in the browser and check the visible result.
  For example, switch languages and verify the URL, document direction and focus. Compare console
  and network activity with server errors if the result is unexpected.
- **Why did the UI update or stall?** Use [React inspection][react] in `agent-browser` to trace
  which components rendered after a preference change or which Suspense boundary is still waiting.

Keep the [production build and regression checks](05-delivery.md#verification) for delivery.

[mcp]: https://nextjs.org/docs/app/guides/mcp
[react]: https://nextjs.org/blog/next-16-3-ai-improvements#agent-browser-with-react-introspection

## Performance review

Use [`next-bundle-optimizer`][bundles] in audit mode to compare what ships to the browser. For a
standalone [snapshot](https://nextjs.org/docs/app/api-reference/cli/next#next-analyze-options), run
`npm exec -- next analyze --output --snapshot before-hebrew`. Give the next capture a new name. When
a production build is already due, [Next.js 16.5](https://nextjs.org/blog/next-16-5) can capture the
report in the same compilation with `npm run build -- --analyze`.

Compare the same routes, tool versions and settings. Trace changed imports and count shared files
once. Keep reports local. Attributed bundle sizes describe build output. Measure browser requests
separately, including translated strings passed to Client Components in the page response.

The English baseline at `876924d` used Next.js 16.5.3, React 19.3.1 and Node 26.15.1. The
`english-876924d` snapshot attributed 285,854 compressed client bytes to home, 288,078 to account,
274,754 each to activity and the admin directory, and 276,600 to admin detail. These totals include
deferred assets and overlap across routes. The global error page imports the small shared English
catalog. The full page catalog had no client bundle contribution. Recreate the baseline from that
commit if the local report is unavailable.

For a slow server response, try [Request Insights][insights] in a disposable development setup with
synthetic data. Enable `experimental.requestInsights` for the investigation and restart `next dev`.
Inspect compilation, metadata, fetching and rendering separately. Timelines can include URLs and the
server retains up to 500 requests in memory. Verify any improvement in a production build. Evaluate
[`next-performance`][performance] separately before adding a skill.

During upgrades, consider the [agent-assisted upgrade guide][upgrade]. Review the target release,
codemods and verification plan before approving an upgrade. Keep the existing security reminders.

[bundles]: https://www.skills.sh/vercel/next.js/next-bundle-optimizer
[insights]: https://nextjs.org/docs/app/guides/request-insights
[performance]: https://www.skills.sh/vercel/next.js/next-performance
[upgrade]: https://nextjs.org/docs/app/guides/upgrading/agent-upgrade
