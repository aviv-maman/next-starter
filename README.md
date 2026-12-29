# Next.js starter

A full-stack Next.js application with strict TypeScript, server-rendered translations and unstyled
HTML. The current build serves an English home page. The server can connect to PostgreSQL through
[Drizzle](docs/03-database.md). GitHub sign-in is
[planned](docs/05-delivery.md#implementation-order).

## Run locally

Use the [Node.js version](.node-version) and [Bun version](package.json) pinned in the repository.

1. Run `bun install --frozen-lockfile`.
2. Copy `.env.example` to `.env.local` if missing. Set `DATABASE_URL` to the application role's URL.
   See [configuration](docs/06-configuration.md). The home page opens no database connections.
3. Run `bun run dev` and open [the home page](http://127.0.0.1:3000).

Edit [the page](src/app/page.tsx) or [its English messages](messages/en.json). See the
[starter guide](docs/README.md) for the application structure and conventions.

## Verify changes

- Enable [Git hooks](https://git-scm.com/docs/githooks) once per clone with `bun run hooks:install`.
- Install browsers once with `bun run playwright install chromium firefox webkit`.
- Run `bun run check` before review. Run `bun run test:db` separately for PostgreSQL changes. See
  [delivery](docs/05-delivery.md#verification) for prerequisites.
