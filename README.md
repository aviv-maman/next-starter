# Next.js starter

A full-stack Next.js application with strict TypeScript, server-rendered translations and unstyled
HTML. Sign in with GitHub to view your account and sign out. Better Auth stores sessions in
[PostgreSQL](docs/03-database.md). Keep this build private while
[invitation support](docs/05-delivery.md#implementation-order) is under development.

## Run locally

Use the [Node.js version](.node-version) and [Bun version](package.json) pinned in the repository.

1. Run `bun install --frozen-lockfile`.
2. [Prepare PostgreSQL](docs/06-configuration.md#prepare-postgresql) and apply migrations.
3. Copy `.env.example` to `.env.local` if missing. Set the runtime database URL, origin, secret,
   GitHub credentials and registration mode. See [configuration](docs/06-configuration.md).
4. Run `bun run dev` and open [the home page](http://127.0.0.1:3000). For a new account on an
   isolated local instance, set `REGISTRATION_MODE=open` before starting.

Edit [the page](src/app/page.tsx) or [its English messages](messages/en.json). See the
[starter guide](docs/README.md) for the application structure and conventions.

## Verify changes

- Enable [Git hooks](https://git-scm.com/docs/githooks) once per clone with `bun run hooks:install`.
- Install browsers once with `bun run playwright install chromium firefox webkit`.
- Run `bun run check` before review. Run `bun run test:db` and `bun run test:auth` separately. See
  [delivery](docs/05-delivery.md#verification) for prerequisites.
