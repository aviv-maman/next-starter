# Delivery

## Development commands

Use the repo root for these commands. Check the running Node version against
[.node-version](../.node-version).

Use the pinned Node and `npm ci`. Start the app with `npm run dev`. Format edited files with the
local Biome CLI. `npm run format` formats the whole repo, so review the diff. Run `npm run lint` for
the repo's zero-warning and zero-info policy, `npm run typecheck` for generated Next.js types and
TypeScript, and `npm run test:unit` for the Node suites. `npm run check` runs all three.

## Verification

1. Check `git status -sb` and `git diff --check`. Read the diff including catalog and lock changes.
2. Run `npm run check` and `npm run build`. Use `npm start` for production inspection after
   building. Stop the development server for the same checkout before producing a standalone release
   build.
3. With the pinned Playwright available, use `npm exec -- playwright install chromium webkit` once
   in an approved environment. Run
   `npm run test:e2e -- --project=chromium --project=webkit --project=http`. The full local matrix
   also includes Firefox and mobile Chrome. Install Firefox for the full run. To run every local
   project with installed browsers, use `npm run test:e2e` without filters.
4. Browser setup creates two temporary production builds, one normal with an accessibility probe and
   one with injected errors. Keep both ports free. The tests check startup, use filtered
   environments and clean up after themselves. Expected synthetic failures appear in the logs.
5. Record the exact checks, failures and skips. The [CI workflow](../.github/workflows/ci.yml) runs
   static checks, tests and production browser builds. PostgreSQL and provider suites return with
   their implementations.

## Accessibility

- Start with native landmarks, buttons, labels and a working skip link. Use logical CSS properties.
  Keep accessible names consistent with visible copy. Isolate mixed-direction values.
- Exercise English and Hebrew with keyboard only, a screen reader, enlarged text, forced colors,
  reduced motion and narrow screens. Follow [WCAG 2.2 AA](https://www.w3.org/TR/WCAG22/). Test focus
  after navigation, filtering, error recovery and removal. Keep targets at least 24 CSS pixels.
- Check raw HTML before JavaScript, reload with preferences, pause hydration and block cookie
  access. Run the existing axe helper with representative states. Use a real screen reader for
  announcements. Record what was actually tested. Never paste an unsanitized accessibility report
  into a PR.

## Working locally

Enable project hooks once with `npm run hooks:install`. Use [package.json](../package.json) for the
exact command. The pre-commit guard protects main and checks staged content. The message hook checks
the subject. The push hook guards main. Use a feature branch and review the staged diff. Keep
commits and publication subject to the [working rules](../AGENTS.md).

## Pull request titles

Use `type(scope): Description` with a lowercase kebab-case scope, uppercase initial, maximum 100
characters and no final period. Use an optional exclamation mark immediately before the colon for
breaking changes. See [the validator](../scripts/check-subject.ts) for allowed types.

```powershell
$env:PR_TITLE = "docs(starter): Describe the bilingual foundation"
node scripts/check-subject.ts
```

Check the exact title before opening and again before merging. Stop on failure. Follow the
[template](../.github/pull_request_template.md), describe visible behavior, identify skills used and
list verification gaps. Confirm the remote head before merging. Keep the diff focused.
