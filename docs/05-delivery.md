# Testing and delivery

## Development commands

| Command          | Purpose                                               |
| ---------------- | ----------------------------------------------------- |
| `pnpm dev`       | Start the Next.js development server                  |
| `pnpm format`    | Apply Biome formatting                                |
| `pnpm lint`      | Check Biome, Markdown and spelling without edits      |
| `pnpm typecheck` | Run TypeScript checks without emitting files          |
| `pnpm test`      | Run unit tests, build and verify startup and browsers |
| `pnpm check`     | Run lint, type checks and tests                       |
| `pnpm build`     | Produce the production build                          |

Enable the repository hooks with `pnpm hooks:install` once per clone. Check
`git config --show-origin --get core.hooksPath` first if the installer reports a conflict. Keep
existing custom hooks until you have reviewed how to combine them.

- [Pre-commit](../.githooks/pre-commit) blocks commits on `main`, checks staged whitespace and runs
  lint and type checks against a temporary copy of the index. The working-tree hook and
  [launcher](../scripts/check-index.ts) export the staged files, including scripts and settings.
  [Node](https://nodejs.org/api/cli.html#--run-script) resolves the tools from the existing
  installation. After a dependency change the installed versions can differ from the staged lock.
  The frozen CI installation is authoritative. [Biome](https://biomejs.dev/reference/cli/) Info
  diagnostics, warnings, errors and pending assists block commits and CI, as do
  [Markdownlint](https://github.com/DavidAnson/markdownlint-cli2) and
  [cSpell](https://cspell.org/docs/getting-started) issues.
- [Commit messages](../scripts/check-subject.ts) follow `type(scope): Description`, for example
  `fix(web): Restore keyboard focus`. Use a lowercase kebab-case scope, an uppercase initial, no
  final period and at most 100 characters. Generated merge, revert and fixup messages are exempt.
- [Pre-push](../.githooks/pre-push) blocks direct updates to remote `main`.

Use a feature branch, independent review and explicit approval before opening a pull request.
Include the [skills used and verification results](../.github/pull_request_template.md).

Use `pnpm test:unit` for configuration, build isolation, Biome and Git hook tests. Keep Node.js for
unit and integration tests. Add serial `test:integration` coverage on disposable PostgreSQL when
persistence arrives.

[Playwright setup](../tests/browser-setup.ts) builds each application in a separate temporary
directory when tests run. Discovery requires no build or running server. We copy application sources
and configuration without local environment files. An [allowlist](../tests/env.ts) limits the host
settings passed to each build and server. Each pair shares its own synthetic secret and receives no
migration credentials. The editor and direct Playwright commands can still pass host settings to
test workers. Keep worker inputs synthetic. The regular `pnpm build` command remains independent.

The [browser launcher](../scripts/check-browser.ts) runs both suites together in `pnpm test` and
`pnpm check`. The normal app runs on `127.0.0.1:3099` and the error fixture on `127.0.0.1:3100`.
This exercises the same routing as VS Code. Each individual command uses port 3100.

- `pnpm test:e2e` checks invalid startup, runs [HTTP header checks](../tests/e2e/headers.http.ts)
  once and runs browser scenarios in all four projects.
- `pnpm test:errors` replaces the page and layout with [fixtures](../tests/errors/) only in its
  disposable copy. Synthetic exceptions are expected in server output. Verify keyboard retry,
  recovery and focus in all four projects. Import `test` from the
  [error fixture](../tests/errors/fixture.ts) in error specs so they use the fixture server during
  combined runs. Keep the normal smoke tests to cover the real layout.
- Use the scripts to run individual cases too, for example `pnpm test:e2e --project=webkit`. Both
  suites share [one configuration](../playwright.config.ts).

In [VS Code](https://playwright.dev/docs/getting-started-vscode), select a project in the Playwright
sidebar and use Run Test or Debug Test. Select `http` for the header check.

When you open the starter directly, its [workspace setting](../.vscode/settings.json) reruns setup
before each run. If you open a parent directory, select the starter configuration and set
`"playwright.runGlobalSetupOnEachRun": true` in the active
[workspace or user settings](https://code.visualstudio.com/docs/configure/settings#_workspace-settings).
Otherwise, the extension can reuse an older build after source edits.

VS Code and direct Playwright runs check startup and start both apps, even for one test. They use
loopback ports 3101 and 3102 so the editor can keep servers alive between runs without blocking the
pnpm commands. To change ports, set `E2E_WEB_PORT` to the first free port. A combined run also
requires the next port. Use `pnpm exec playwright test --list` to check discovery.

Use [ARIA snapshots](https://playwright.dev/docs/aria-snapshots) for the relevant accessible
structure and names. Check focus and activation separately. Record actual screen-reader behavior
only after manual verification.

## Implementation order

1. Create the [repository and layout](01-architecture.md#organization). Set up the
   [toolchain](02-technology-stack.md#version-1-dependency-baseline), environment validation,
   translations and automated checks.
2. Connect [Drizzle Postgres](03-database.md) to disposable PostgreSQL. Generate, inspect and apply
   migrations. Verify connection reuse, rollback, reconnect and clean shutdown.
3. Integrate Better Auth. Demonstrate GitHub sign-in, a protected page and sign-out locally. Keep
   this intermediate build private until registration controls are verified.
4. Implement [registration and invitations](04-authentication.md#registration). Test each mode,
   including missing and invalid configuration. Force a failure after invitation validation and
   before the account write commits. Verify rollback leaves the code usable. Race two redemptions
   and verify one account at most can claim the code.
5. Add [administrator configuration](04-authentication.md#administrators) and account settings. Test
   zero, one and multiple administrators, denied requests, and removal after restart.
6. Run all checks and a production build. Document setup, GitHub OAuth configuration, first
   registration, administrator assignment, migrations and deployment.

## Verification

- Run [Playwright](https://playwright.dev/docs/browsers) in Chromium, Firefox, WebKit and emulated
  Pixel 7 Chrome. CI retries failed browser tests once and fails the check on a flaky result. Use
  controlled OAuth responses in automation. Verify a real GitHub callback separately. Keep live
  credentials out of pull request jobs, logs, browser traces and client bundles.
- Use a fresh disposable PostgreSQL instance for each integration or browser run. Exercise schema
  generation, session reads, renewal, revocation, sign-out, access control and rate limiting on the
  actual routes. Keep existing development and production databases isolated.
- Verify Windows x64 development and a Linux x64 production build. Check Linux ARM64 on the target
  before claiming support. Package availability alone cannot establish runtime behavior.
- Review the lockfile, peer dependencies, install scripts, licenses and
  [security advisories](https://pnpm.io/cli/audit) before deployment. Check upstream policies for
  [Next.js](https://github.com/vercel/next.js/security),
  [Better Auth](https://github.com/better-auth/better-auth/security) and
  [Drizzle](https://github.com/drizzle-team/drizzle-orm/security). Review server authorization and
  confirm the production build keeps credentials private.

## First pull request

After publication approval, have the owner initialize the remote with a README on `main`. Start the
first feature branch from that commit in a clean clone and bring over the reviewed project files.
Keep private settings and generated files out of the commit.

On Windows, explicitly [stage executable modes](https://git-scm.com/docs/git-add) for the three
hooks when preparing the initial commit. Run `git add --chmod=+x` with the paths for `pre-commit`,
`commit-msg` and `pre-push` under `.githooks/`. Verify mode `100755` with
`git ls-files --stage .githooks`. Publish only the feature branch for the approved pull request.

## Continuous integration

The [GitHub Actions workflow](../.github/workflows/ci.yml) runs on pull requests to `main` and
manual dispatch. It cancels superseded PR runs and uses Ubuntu 24.04, read-only repository
permissions and a frozen install. Verify that [Git hooks](https://git-scm.com/docs/githooks) are
executable before installation. Record the clean Linux job duration against the ten-minute budget,
including the frozen install, browser dependencies, both production builds and all tests. Add a
fresh
[PostgreSQL service container](https://docs.github.com/en/actions/tutorials/use-containerized-services/create-postgresql-service-containers)
for each database-backed suite when persistence is introduced. Stay within
[free compute and storage allowances](https://docs.github.com/en/billing/concepts/product-billing/github-actions).
Do not enable billing or incur overages without approval.
