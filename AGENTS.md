# Starter working rules

- For starter work, [resume from the roadmap](docs/09-roadmap.md#resume-here). Discuss the current
  step before coding. Keep only remaining work and the next action in the roadmap. Save decisions in
  the owning guide and report checks in the review.
- At the [foundation steps](docs/09-roadmap.md#foundation-contract), preserve the local skills and
  their lockfile. Introduce the next feature only when its roadmap step starts.
- Keep it simple. Use existing tools and add tests only for meaningful risks or regressions.
- Follow [project conventions](docs/02-technology-stack.md#coding-conventions) and keep the foundation unstyled.
- When changing server reads, metadata, loading UI or mutations, check
  [React `cache()`, streaming and data freshness](docs/02-technology-stack.md#server-reads-and-writes).
- When adding state, effects or form controls, check
  [React state ownership](docs/02-technology-stack.md#client-state-and-forms).
- When changing rendering, navigation or interactions,
  [verify the affected flow in a browser](docs/skills.md#runtime-verification).
- When writing or reviewing server-side catches or the helpers they call, check
  [when to use `unstable_rethrow`](docs/02-technology-stack.md#server-side-error-handling).
- Protect secrets. Use synthetic credentials and disposable test data.
- Run relevant checks and report gaps. Keep changes local for review until approved.
- Ask before publishing, installing software or spending money.
- [Validate PR titles](docs/05-delivery.md#pull-request-titles) before opening and merging.
  Follow the [PR template](.github/pull_request_template.md).

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->
