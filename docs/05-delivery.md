# Delivery

## Local commands

Use the [Node pin](../.node-version) and npm. Run `npm ci` for a fresh checkout. Keep
`npm run dev` bound to loopback. See [package scripts](../package.json) for the complete list.

## Verification

1. Run `git diff --check` and review the entire diff. Keep the design docs next to the code.
2. Run `npm run check`. It calls the Biome wrapper, Next.js type generation, TypeScript and
   [the staged-content hook test](../tests/unit/hooks.test.ts). It starts no private services.
3. Run `npm run build` and `npm start`. Request `/` with JavaScript disabled, then enable it.
   Both should serve the same Hello world message. Request `/missing` and confirm HTTP 404.
   Check console and server diagnostics after a reload. Verify the generated root layout type.
4. Inspect [CI](../.github/workflows/ci.yml) for the commands applied to a clean checkout.
   The previous starter's browser suite lives on the reference branch. Add browser coverage as
   the corresponding screens and failure fixtures return. Use [the browser guide](skills.md#runtime-verification)
   for a local smoke check until then. Record the production build, ports and test scope for review.

## Accessibility

- Start with native landmarks, buttons, labels and a working skip link. Use logical CSS properties.
  Keep accessible names consistent with visible copy. Isolate mixed-direction values.
- Exercise English and Hebrew with keyboard only, a screen reader, enlarged text, forced colors,
  reduced motion and narrow screens. Follow [WCAG 2.2 AA](https://www.w3.org/TR/WCAG22/). Test focus
  after navigation, filtering, error recovery and removal. Keep targets at least 24 CSS pixels.
- Check raw HTML before JavaScript, reload with preferences, pause hydration and block cookie
  access. At milestone 7, run axe with representative states. Use a real screen reader for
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
