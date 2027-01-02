# Next.js starter

The [home page](src/app/[locale]/page.tsx) renders in English at `/en` and Hebrew at `/he`. The
[document layout](src/app/[locale]/layout.tsx) sets the language and text direction on the server.
You can run both pages without external services or application settings.

## Run locally

Use Node 26.15.1 from [.node-version](.node-version) and npm. In PowerShell use `npm.cmd` if
execution policy blocks `npm.ps1`.

```sh
npm ci
npm run dev
```

Open [the home page](http://127.0.0.1:3000/). For a production build stop development, run
`npm run build` and then `npm start`. Run `npm run check` for lint, generated routes, TypeScript and
unit tests. Run `npm run test:e2e` with Chromium, WebKit and Firefox installed to check the
bilingual header, keyboard controls, saved preferences, error recovery and response headers.

## Explore the starter

Start with [the request flow](docs/01-architecture.md) and
[the verification guide](docs/05-delivery.md). The [roadmap](docs/09-roadmap.md#resume-here) covers
the remaining work on the private to-do app. The [documentation index](docs/README.md) links the
walkthroughs and design contracts.
