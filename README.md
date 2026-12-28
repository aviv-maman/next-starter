# Next.js starter

A full-stack Next.js application with strict TypeScript, server-rendered translations and unstyled
HTML. The current build serves an English home page. Database access and GitHub sign-in are
[planned](docs/05-delivery.md#implementation-order).

## Run locally

Use Node.js 26.15.1 and pnpm 12.31.0.

1. Run `pnpm install --frozen-lockfile`.
2. Copy `.env.example` to `.env.local` if the private file is missing. Set `BETTER_AUTH_SECRET` to a
   unique secret generated from at least 32 random bytes. The example database and GitHub values are
   enough for the home page. Replace them before connecting real services. See
   [configuration](docs/06-configuration.md).
3. Run `pnpm dev` and open [the home page](http://localhost:3000).

Edit [the page](src/app/page.tsx) or [its English messages](messages/en.json). See the
[starter guide](docs/README.md) for the application structure and conventions.

## Verify changes

- Enable [Git hooks](https://git-scm.com/docs/githooks) once per clone with `pnpm hooks:install`.
- Install the test browsers with `pnpm exec playwright install chromium firefox webkit` if the
  matching binaries are missing.
- Run `pnpm check` for Biome, Markdown, spelling, type checks, unit and Git hook tests, production
  builds, startup validation and browser checks. The two test servers use loopback ports 3099 and
  3100 by default.

See [testing and delivery](docs/05-delivery.md) for running individual tests and preparing the first
pull request.
