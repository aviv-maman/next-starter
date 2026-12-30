# Next.js starter

A full-stack Next.js application with strict TypeScript, server-rendered translations and unstyled
HTML. Sign in with GitHub to edit your [display name](docs/04-authentication.md#display-name) and
[manage your sessions](docs/04-authentication.md#personal-sessions). Better Auth stores sessions in
[PostgreSQL](docs/03-database.md). New accounts require an
[invitation](docs/04-authentication.md#invitation-codes) with the example configuration. Keep the
build private until the [release checks](docs/07-security.md#release-checks) pass.

## Run locally

Use the [Node.js version](.node-version) and [Bun version](package.json) pinned in the repository.

1. Run `bun install --frozen-lockfile`.
2. Choose [Native PostgreSQL 19](docs/06-configuration.md#native-postgresql-19) or
   [Docker Compose](docs/06-configuration.md#docker-compose) and follow the setup instructions to
   create the database roles and apply migrations.
3. Copy `.env.example` to `.env.local` if missing. Set the runtime database URL, origin, secret,
   GitHub credentials and registration mode. See [configuration](docs/06-configuration.md).
4. For a new account in invitation mode, [issue a code](docs/04-authentication.md#invitation-codes)
   in a separate operator shell.
5. Run `bun run dev` with the application role and open [the home page](http://127.0.0.1:3000).

Edit [the page](src/app/page.tsx) or [its English messages](messages/en.json). See the
[starter guide](docs/README.md) for the application structure and conventions.

## Verify changes

- Enable [Git hooks](https://git-scm.com/docs/githooks) once per clone with `bun run hooks:install`.
- Install browsers once with `bun run playwright install chromium firefox webkit`.
- Run `bun run check` for lint, type checks and unit tests.
- Before review, also run `bun run test:db`, `bun run test:auth` and `bun run test:e2e`. See
  [delivery](docs/05-delivery.md#verification) for prerequisites.
