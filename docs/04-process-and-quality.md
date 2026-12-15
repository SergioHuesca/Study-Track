# 04 · Process, quality and delivery

Status: **Draft for Product Owner approval** (Sprint 0, revised after 3-reviewer review)

## 1. Team and agentic workflow

Sergio is the **Product Owner**: approves scope at sprint planning and accepts stories on the
preview link at the sprint review. Everything else is done by specialised Claude agents:

| Role | Responsibility |
| --- | --- |
| Scrum lead / PM (thread lead) | Plans sprints, keeps the backlog, runs reviews, reports to Sergio |
| Architect | Designs each story (data, actions, UI flow), writes ADRs |
| Implementer | Writes code + tests on a feature branch |
| Test engineer / QA | Adds missing tests, runs e2e and exploratory QA on the preview |
| DevOps | CI/CD, environments, migrations, backups, release, rollback |
| **Adversarial reviewers** | Independent reviews at every gate (below) |

### Review gates

Gates: **plan & design** (one gate per story, before code) → **implementation & tests**
(on the PR) → **deploy** (release checklist, once per sprint release).

Reviewer lenses, each run independently without seeing the others' findings:

1. **Correctness & maintainability** — bugs, edge cases, design, readability, test quality
2. **Security & reliability** — authz, validation, secrets, failure modes, data integrity, migrations
3. **Product, UX & accessibility** — meets AC, mobile ergonomics, a11y, performance

Findings are *blocker / major / minor / nit*. Blockers and majors are fixed before the work
moves on, then re-checked by the reviewer who raised them; minors are fixed or ticketed;
disagreements are recorded. Each PR carries a **Review log** table.

**Review intensity — decided 2026-12-15: risk-tiered mode** (approved by Sergio):

- **Full mode (as requested):** all 3 lenses at every gate for every story.
  ≈ 21 stories × 2 gates × 3 = ~126 reviews + 4 release reviews before Jan 10.
- **Risk-tiered mode (recommended):** all 3 lenses on anything touching auth, data/migrations,
  CI/CD, release or security headers, on every release, and on this plan. One reviewer
  (the most relevant lens) on low-risk UI, copy and docs changes. Dependabot patch/minor
  updates auto-merge when CI is green. This roughly halves the review time and tokens and
  keeps the Jan 3 must-ship line realistic.

Token economy: reviewers get the diff, the story AC and the relevant doc sections, not the
whole repo; reviews run in parallel.

## 2. Test strategy

| Layer | Tool | Scope | Gate |
| --- | --- | --- | --- |
| Static | `tsc --noEmit`, ESLint, Prettier check, gitleaks | whole repo | must pass |
| Unit | Vitest | `src/domain/*` (calendar, coverage, streaks, pace, scores), content schema, Zod schemas | **≥ 90% lines and branches on `src/domain`** (no global % target) |
| Integration | Vitest + Postgres 17 container | server actions & repositories: auth required, validation, `user_id` scoping; migrations apply from zero; destructive-migration check | must pass |
| Component | Testing Library | interactive components (optimistic tick + revert, log form retry) | must pass |
| E2E | Playwright | journeys: sign-in gate, onboarding, tick item, log session, streak/pace shown. **PRs:** Chromium desktop + Pixel 7. **Nightly on `main`:** + WebKit iPhone. | must pass |
| Accessibility | @axe-core/playwright + checklist (§4) | every page in e2e | no serious/critical violations |
| Performance | Lighthouse CI (mobile), median of 3 runs on the preview | Today page | warns below Perf 90 / A11y 95; becomes a fail once stable for 2 sprints |
| Preview smoke | Playwright against the preview URL | Today renders signed in | must pass (skipped on Dependabot PRs, which can't read the secrets) |

- Time-dependent logic takes an injected clock; tests cover time-zone/DST boundaries and the
  plan edges (before Week 1, Week 24, after the exam).
- **E2E auth:** the runner inserts a `session` row for the seeded user and signs the cookie with
  that environment's secret into Playwright `storageState`. No test-only code in the app; the
  e2e build is the production build.
- Seed script (`pnpm db:seed`) creates the test user, settings and a realistic history
  (some ticks, sessions across weeks, a streak) for previews, e2e and demos.
- QA per story: the QA agent walks the AC on the preview at 360 px and 1440 px and attaches
  screenshots to the PR.

## 3. CI/CD

```
PR opened/updated  (GitHub Actions "ci", parallel jobs, ≤ 10 min, cancel superseded runs)
  ├─ static:       install (frozen, cached) → lint → typecheck → gitleaks → audit
  ├─ unit:         vitest + coverage gate
  ├─ integration:  Postgres 17 service → migrate from zero → vitest integration → migration safety check
  └─ e2e:          build → start → Playwright (cached browsers) Chromium + Pixel 7
  Vercel Git: preview deploy (migrates `preview` DB) → "preview" job: smoke + Lighthouse (bypass header)

merge to main (squash, Conventional Commits)
  └─ "staging": vercel build + deploy (preview target) → alias to the stable staging URL → smoke

sprint review accepted by Sergio (rejected stories reverted or flagged off first)
  └─ "release" (workflow_dispatch, GitHub environment `production` with required reviewer Sergio,
               concurrency: release, cancel-in-progress: false)
       1. vercel pull --environment=production
       2. vercel build --prod                       (a build failure stops here; DB untouched)
       3. Neon snapshot branch of main               (backup point)
       4. drizzle-kit migrate on main                (expand-only, already verified in CI)
       5. vercel deploy --prebuilt --prod
       6. smoke test production
       7. on failure: vercel rollback + open `incident` issue; on success: tag vX.Y.Z + notes
nightly: encrypted pg_dump backup · pnpm audit · WebKit e2e on main
```

- `vercel.json` sets `git.deploymentEnabled.main = false`, so `main` never auto-deploys and
  migrations always run before new code; previews keep deploying from Git.
- Because migrations are expand-only, the previous deployment still works on the new schema,
  so rollback is safe. Contract migrations follow 03 §3 (separate later release; rollback
  past one = restore the pre-migration snapshot). After a rollback, the production domain stays on the old deployment
  until the next promote (runbook).
- Versioning: a small tag script in the release job (no release-please).
- Branch protection on `main`: PR, all `ci` checks green, conversations resolved, linear
  history, no force-push. Branch names: `feat|fix|chore/S-xx-short-name`.
- Dependabot: weekly, grouped; patch/minor auto-merge on green (if risk-tiered mode is approved).
- Workflows: least-privilege `permissions:`, SHA-pinned actions.

## 4. Definition of Done

A story is done when:

1. AC met and demonstrated on the preview / staging URL.
2. Unit / integration / e2e tests written and green; coverage gate holds.
3. Adversarial review passed (per the approved review mode); blockers/majors fixed.
4. No new lint/type errors; no high/critical audit findings in production dependencies.
5. Accessibility checklist: axe clean; keyboard-operable; visible focus; dialogs trap and
   restore focus; `aria-live` for async errors; status never by colour alone; touch targets
   ≥ 44 px; respects `prefers-reduced-motion`; Spanish plan content marked `lang="es"`;
   works at 360 px and 1440 px.
6. Docs updated (README, ADR if a decision was made, runbook if ops changed).
7. Merged to `main` and live on staging.
8. **Sergio accepted it on staging** (sprint review).
9. Released to production; production smoke green.

## 5. Ceremonies (async, in the project thread)

- **Sprint planning:** proposed sprint backlog → Sergio approves.
- **Progress:** checklist in the thread (no message noise).
- **Sprint review:** preview link + what shipped → Sergio accepts or rejects each story.
- **Retro:** keep / change / try in `docs/sprints/sprint-N.md`.

## 6. Risks

| Risk | Impact | Mitigation |
| --- | --- | --- |
| MVP not ready by Jan 3 (holidays, review load) | Plan starts without tracker | Walking skeleton in prod by Dec 23; must-ship line in 02; risk-tiered reviews; small PRs (< 400 lines). |
| Sergio unavailable over the holidays | Acceptance delayed | Async acceptance; work continues on staging; nothing ships to prod unaccepted. |
| Sprint 3 is 4 days over New Year | MVP partly late | Must-ship line; S-07/S-10 expected to spill into Sprint 4. |
| Free-tier limits (Neon 100 CU-h/month, 10 branches; Vercel Hobby) | Slow first load / downtime | One user ≈ tiny load; only 2 Neon branches + snapshots (pruned); check usage monthly; any upgrade asked first. |
| Neon cold start after 5 min idle | Slower first page | Accept for MVP; measure LCP warm and cold; revisit if annoying. |
| Curriculum edits break progress | Lost ticks | Stable item ids + snapshot test + `content-changes.md`. |
| Preview migrations collide between PRs | Broken preview | One developer stream; runbook "reset preview branch". |
| Motivation features don't motivate | Low usage | Weekly-use metric (01 §4) reviewed at the Sprint 4 review. |
