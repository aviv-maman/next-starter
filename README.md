# Next.js starter

A full-stack Next.js application with strict TypeScript, server-rendered translations and unstyled
HTML. The current build serves an English home page. Database access and GitHub sign-in are
[planned](docs/05-delivery.md#implementation-order).

## Run locally

Use the [Node.js version](.node-version) and [pnpm version](package.json) pinned in the repository.

1. Run `pnpm install --frozen-lockfile`.
2. Run `pnpm dev` and open [the home page](http://127.0.0.1:3000).

The home page works without credentials. See [configuration](docs/06-configuration.md) when
connecting services.

Edit [the page](src/app/page.tsx) or [its English messages](messages/en.json). See the
[starter guide](docs/README.md) for the application structure and conventions.

## Verify changes

- Enable [Git hooks](https://git-scm.com/docs/githooks) once per clone with `pnpm hooks:install`.
- Install browsers once with `pnpm exec playwright install chromium firefox webkit`.
- Run `pnpm check` before review. See [delivery](docs/05-delivery.md) for focused commands.
