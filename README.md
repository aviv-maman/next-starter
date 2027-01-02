# Next.js to-do starter

A bilingual App Router foundation for learning React and Next.js by building a private to-do list.
The current app has a localized home, language and accessibility controls, 404s and error recovery.
The list, authentication, database and admin screens are [planned](docs/09-roadmap.md).

## Run locally

Use the Node version in [.node-version](.node-version) and its npm. In Windows PowerShell use
`npm.cmd` when execution policy blocks `npm.ps1`.

```sh
npm ci
npm run dev
```

Open [English](http://127.0.0.1:3000/en) or [Hebrew](http://127.0.0.1:3000/he). Try the skip link,
enlarge text, switch language and refresh. Visit `/he/missing` to test RTL recovery. No environment
file, database, OAuth registration or email server is required.

## Check a change

```sh
npm run check
npm run build
npm start
```

For browser tests use [the verification guide](docs/05-delivery.md#verification). To edit copy,
change [English](messages/en.json) and [Hebrew](messages/he.json) together. Shared recovery labels
also have to work outside the layout. Keep both shared catalogs small.

## Before implementing the product

Start with the [guide](docs/README.md), [roadmap](docs/09-roadmap.md),
[architecture](docs/01-architecture.md) and [database contract](docs/03-database.md). The feature
sequence and acceptance tests live in the roadmap. All changes stay local for review.
