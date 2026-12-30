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
project's [schema and migration workflow](03-database.md#migration-ownership).

Check framework examples against the installed Next.js documentation. Use the development loop only
with an authorized local server and existing tools. Prefer the project's Playwright tests and
disposable browser contexts. Keep credentials out of recordings. Apply database advice to
self-hosted PostgreSQL. No hosted service is required.
