<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->

## Study-Track conventions

- Read `docs/` first: scope (01), backlog and acceptance criteria (02), architecture and security (03), process and Definition of Done (04).
- Node 24 (`.nvmrc`), pnpm. Before pushing, run `pnpm lint && pnpm typecheck && pnpm format:check && pnpm test:coverage && pnpm build`.
- `src/domain/` is pure logic (no Next, React, DB imports) with ≥ 90% coverage; inject the clock, never call `new Date()` inside it.
- Every Server Action calls `requireUser()` (added in S-03) and validates input with Zod.
- Branches: `feat|fix|chore/S-xx-short-name` (target; agent sessions may be limited to their assigned branch). Conventional Commits. Fill the PR template's Review log.
- No secrets in git: the repo is public.
- Do not upgrade Next.js or other major dependencies mid-sprint on your own; upgrades come through Dependabot PRs or a planned story.
