# Delivery

## Local commands

Use the [Node pin](../.node-version) and npm. Run `npm ci` for a fresh checkout. Keep `npm run dev`
bound to loopback. See [package scripts](../package.json) for the complete list.

## Verification

1. Run `git diff --check` and review the entire diff. Keep the design docs next to the code.
2. Run `npm run check`. It calls the Biome wrapper, Next.js type generation, TypeScript and
   [the staged-content hook test](../tests/unit/hooks.test.ts) and
   [locale checks](../tests/messages.test.ts). It starts no private services.
3. Run `npm run build` and `npm start`. Visit `/en` and `/he` with and without JavaScript. Check the
   translated title, heading and language control, `lang` and `dir`. Verify `/` redirects to the
   preferred locale and `/missing` redirects to a localized 404. With JavaScript enabled, switch
   languages using repeated query keys and a fragment. Check Back and Forward. With redirects
   disabled and no locale cookie, request `/fr`. Expect a 307 to `/en/fr` for English or `/he/fr`
   for Hebrew. Follow the redirect and expect a 404. Request `/he/missing.png` and expect a Hebrew
   404 directly. Check each 404's language, translated heading and link back to the localized home
   page. Inspect browser and server diagnostics.
4. Run `npm run test:e2e` with the Playwright browsers installed. Import `test` from the
   [shared fixture](../tests/fixture.ts). Public screens and HTTP checks use the normal app. Use
   `test.use({ injectFailures: true })` for injected failures. Each worker slot builds only the
   selected apps and reuses those builds across browsers within the run.
   [Browser setup](../tests/browser-setup.ts) checks a temporary file over HTTP before running
   tests. The npm command starts at port 3099, direct Playwright runs at 3101. Set `E2E_WEB_PORT` to
   change the starting port. Each worker slot uses two adjacent ports. See the
   [browser guide](skills.md#runtime-verification) for manual checks.

## What each check catches

| Check                    | Example failure                                                                                                                   |
| ------------------------ | --------------------------------------------------------------------------------------------------------------------------------- |
| Git attributes and Biome | Git normalizes text to LF. Biome flags CRLF in a formatted file.                                                                  |
| `npm run lint`           | Unused imports and locals are errors. The wrapper also fails on warnings, unapplied assists and Info diagnostics.                 |
| `npm run typecheck`      | `next typegen` updates route helpers before TypeScript checks a literal such as `PageProps<"/missing">`.                          |
| `npm run test:unit`      | The staged snapshot must pass with a clean index and dirty working copy, then fail in the reverse case. Both copies must survive. |
| `npm run build`          | Check the production application separately from the isolated builds in the browser suite.                                        |

[CI](../.github/workflows/ci.yml) runs `npm ci`, `npm run check` and `npm run build` before the
Chromium, WebKit and HTTP projects. The separate
[PR title workflow](../.github/workflows/pr-title.yml) passes the title to the commit subject
validator through `PR_TITLE` on open, reopen, edit and new commits. Editing the title alone leaves
the build and browser tests untouched.

## Accessibility

- In English and Hebrew, press Escape inside the open accessibility menu. Check that the menu closes
  and focus returns to its summary.
- With a screen reader, make the first retry fail and the second succeed. Listen for missing or
  repeated announcements of the error and recovery. Verify that Tab reaches Retry after failure and
  Details after recovery. Record the browser, screen reader and what you heard.
- Start with native landmarks, buttons, labels and a working skip link. Use logical CSS properties.
  Keep accessible names consistent with visible copy. Isolate mixed-direction values.
- Exercise English and Hebrew with keyboard only, a screen reader, enlarged text, forced colors,
  reduced motion and narrow screens. Follow [WCAG 2.2 AA](https://www.w3.org/TR/WCAG22/). Test focus
  after navigation, filtering, error recovery and removal. Keep targets at least 24 CSS pixels.
- Check raw HTML before JavaScript, reload with preferences, pause hydration and block cookie
  access. Run axe with representative states. Use a real screen reader for announcements. Record
  what was actually tested. Never paste an unsanitized accessibility report into a PR.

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
