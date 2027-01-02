# Next.js starter

This is the empty TypeScript App Router template generated with `create-next-app@16.5.3`.
The only page is [the home page](src/app/page.tsx). It renders “Hello world!” using
[the HTML layout](src/app/layout.tsx). There are no required services or application settings.

## Run locally

Use Node 26.15.1 from [.node-version](.node-version) and npm. In PowerShell use `npm.cmd` if
execution policy blocks `npm.ps1`.

```sh
npm ci
npm run dev
```

Open [the home page](http://127.0.0.1:3000/). For a production build stop development, run
`npm run build` and then `npm start`. Run `npm run check` for lint, generated routes, TypeScript
and the Git hook regression test.

## Continue the rebuild

Start at [Resume here](docs/09-roadmap.md#resume-here). The next lesson covers TypeScript and generated
Next.js props. Internationalization, accessible controls, styling and providers follow in separate
milestones. [The docs guide](docs/README.md) links the five design examples, architecture and database.

The old bilingual app is saved locally on `reference/stripped-starter` at `49db100`.
Use `git show reference/stripped-starter:next.config.ts` to compare a file without switching branches.
Keep [the project skill lock](skills-lock.json) and the ignored local skill directories intact.
