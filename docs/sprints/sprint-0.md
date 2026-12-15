# Sprint 0 — Planning and scoping

Goal: an approved plan (vision, MVP, backlog, architecture, security, QA, CI/CD) before any code.

## Adversarial review log (plan gate)

Three independent reviewer agents reviewed the first draft without seeing each other's findings:
**R1** product/scope/UX, **R2** security/architecture/data, **R3** QA/DevOps/process cost.

| # | Sev | Raised by | Finding | Resolution |
| --- | --- | --- | --- | --- |
| 1 | Blocker | R2, R3 | Neon–Vercel preview branches are copies of prod, contradicting "never prod data"; nobody migrated preview DBs | ADR 0002: independent seeded `preview` branch; preview build migrates it |
| 2 | Blocker | R2, R3 | Previews had no working sign-in (GitHub OAuth single callback host) and automation couldn't pass Deployment Protection | ADR 0002: Better Auth `oAuthProxy` + bypass header + runner-minted session |
| 3 | Blocker | R1 | MVP scope unrealistic for ~19 holiday days with 5 gates × 3 reviewers | Must-ship line; gates merged to 3; risk-tiered review mode offered to Sergio; dates fixed |
| 4 | Major | R1, R3 | Sprint 1 overloaded; motivation core (logging, hours) in the last sprint | Settings → Sprint 2; logging + hours → Sprint 2; week browser + PWA → Sprint 3; pace is Must |
| 5 | Major | R1 | Domains mapped per week, but weeks 2 and 17–20 mix domains; 21–24 have none; "readiness" misleading | `domainId` per item; weeks 21–24 = integration; metric renamed "Coverage" |
| 6 | Major | R1 | Checklist granularity undefined | Content rules + Week 5 sample + Week 0 setup list in 02 |
| 7 | Major | R1 | Streak definitions inconsistent; goal edits rewrote history; exam week breaks streak | One "hit" rule shared by metric and streak; `weekly_goal` history; per-week goal override; 1 freeze/month |
| 8 | Major | R1 | Pace formula undefined, ±10 pp too coarse | Explicit formula, shown in items/weeks, ±25% of current week |
| 9 | Major | R1, R2 | Backup relied on an unscheduled backlog item | Nightly encrypted `pg_dump`, pre-migration snapshot, restore rehearsal; export → Sprint 4 (S-19) |
| 10 | Major | R1, R2 | `last_seen` metric had no implementation | `daily_visit` table + S-05 AC5 |
| 11 | Major | R1 | Logging AC ambiguous (tap count, midnight, failed save) | Explicit 4-tap sequence, Yesterday chip, keep form + retry; timing via manual QA |
| 12 | Major | R2 | Allow-list contradictions (sign-ups disabled, hook lacks GitHub id, wrong column) | Hook on `user.create.before` with `github_id` from `mapProfileToUser`; no email linking; re-check in `requireUser()` |
| 13 | Major | R2, R3 | E2E session helper = backdoor and a non-shipped build | Runner inserts session + signs cookie; no test code in app |
| 14 | Major | R2, R3 | Release ordering, prod auto-deploy, concurrency, smoke failure, rollback caveats | Explicit 7-step release; `vercel.json` disables main auto-deploy; no cancel-in-progress; auto rollback + incident; expand-only check |
| 15 | Major | R3 | DoD released to prod before PO acceptance | Acceptance on preview before merge |
| 16 | Major | R3 | WebKit device matrix cost on every PR | Chromium + Pixel 7 on PRs; WebKit nightly |
| 17 | Minor | R2 | CSP nonce can't live in `next.config`; Radix inline styles | CSP in `proxy.ts`; `style-src 'unsafe-inline'` |
| 18 | Minor | R2 | Server Actions don't return 401; in-memory rate limit useless on serverless; route handlers lack Origin check | Tests assert error result; DB-backed rate limit; Origin check on route handlers |
| 19 | Minor | R2 | Data model: text FKs, cascades, enums, `updated_at`, tz validation, untick semantics | Applied in 03 §3 |
| 20 | Minor | R3 | Overall 80% coverage target, flaky Lighthouse gate, serial CI | 90% on `src/domain` only; median-of-3 warn-first; parallel jobs ≤ 10 min |
| 21 | Minor | R1, R3 | Missing onboarding, empty states, seed, local setup, runbook, PR template, branch naming | S-20, S-05 AC4, S-01 AC4–5, S-02 AC4 |
| 22 | Minor | R1 | Exam date/time zone inconsistent and undecided | Single default (Jun 18, 2027); both in Sergio's decision list |
| 23 | Minor | R1 | Scores stories lacked AC; a11y axe-only | AC added; a11y checklist in DoD |
| 24 | Nit | R2, R3 | Session lifetime wording; Neon free limits; audit blocking PRs | Reworded; limits in risks; audit high/critical prod deps + nightly |

## Verification pass

A 4th reviewer re-checked #1–#16 against the revised docs. Remaining gaps it found, now fixed:
preview sign-in needs production first (bootstrap release in S-02 AC2b); acceptance vs.
release timing (merge → staging, release after sprint acceptance); streaks/pace added to the
must-ship line; Week 0 and recurring items' domain rules; automatic freeze and first
`weekly_goal` row (S-20 moved to Sprint 1); backups made a story (S-21); contract-migration
release/rollback procedure; point totals, `domain` type, S-18 definition, e2e in S-01,
`docs/content-changes.md` path, Sprint 3 capacity risk.

All blockers and majors are resolved in the revised docs.

## Outcome

2026-12-15: Sergio approved the Sprint 0 scope with risk-tiered reviews.
