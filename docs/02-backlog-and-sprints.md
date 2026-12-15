# 02 · Product backlog and sprint plan

Status: **Draft for Product Owner approval** (Sprint 0, revised after 3-reviewer review)

Stories use *As Sergio, I want … so that …* intent and testable acceptance criteria (AC).
Estimates are story points (1, 2, 3, 5). Priority: MoSCoW. All dates are local dates in the
user's time zone (Settings; default decided by Sergio, see 01 §8).

## Epics

| ID | Epic | Sprint |
| --- | --- | --- |
| E0 | Engineering foundation (repo, CI/CD, environments, backups) | 1–2 |
| E1 | Private access & onboarding | 1–2 |
| E2 | Plan content & Today view | 1 |
| E3 | Checklist & domain coverage | 2 |
| E4 | Study log & momentum | 2–3 |
| E5 | Scores, weak topics & export | 4 |
| E6 | Engagement extras (offline, reminders, Anki) | Backlog |

## Sprint plan

Sprint 0 ends when Sergio approves this plan (target Dec 16). Reviewed PRs merge to `main`
and deploy automatically to **staging** (a stable preview URL built from `main`). Each sprint
ends with a demo on staging, Sergio's acceptance, then a **production release** of the accepted
work (rejected stories are reverted or feature-flagged off first), and 3 retro bullets in
`docs/sprints/sprint-N.md`. Exception: S-02 makes one bootstrap production release in Sprint 1
(sign-in skeleton only) so that preview sign-in through production works; plan approval covers it.

| Sprint | Dates (2026–27) | Goal | Stories | Points |
| --- | --- | --- | --- | --- |
| 0 | Dec 15 – 16 | Plan approved | these docs | — |
| 1 | Dec 17 – 23 | **Walking skeleton in prod**: signed-in Sergio sees the current week and a countdown | S-01…S-05, S-20 | 18 |
| 2 | Dec 24 – 30 | **Track and log**: checklist, coverage, session log, weekly hours, backups | S-06, S-08, S-09, S-11, S-13, S-21 | 17 |
| 3 | Dec 31 – Jan 3 (4 days) | **Momentum → MVP v1.0**: streaks, pace, edit sessions, week browser, PWA | S-12, S-14, S-15, S-07, S-10 | 12 |
| 4 | Jan 4 – 10 | **Scores, weak topics, export**; first real-week feedback | S-16…S-19 | 11 |

**Must-ship line for Jan 3:** S-01…S-05, S-20, S-08, S-09, S-11, S-13, S-14, S-15, S-21.
First to move if a sprint slips: S-06, S-12, S-07, S-10. Review and tests are never skipped to fit.
Sprint 3 is 4 days over New Year (12 points vs ~2.4/day pace so far): S-07 and S-10 are the
expected spill-over into Sprint 4.

**Holiday availability:** Sergio's acceptance is async (one message on the preview link). If
he is unavailable at a sprint end, work continues on the next sprint and acceptance happens
at the next review; nothing merges to production without his acceptance.

## Content rules (decided before S-04)

**Item granularity** — one checklist item per:
- Jeremy's IT Lab "Day" (video lesson) listed for the week,
- NetAcad reading line (module group) for the week,
- practice bullet clause in the plan (split on the actions listed, max ~5 per week),
- plus two recurring weekly items from the method: *Subnetting drill (15 min)* and *Anki review*.

Each item carries its own `domainId` (1–5), because weeks 2 and 17–20 mix domains.
The weekly *Subnetting drill* item is domain 1 (IP addressing); the weekly *Anki review* item
takes the week's main domain.
Weeks 21–24 (integration labs, mocks, exam) carry category `integration` and count toward
**plan progress** and **pace**, but not toward domain coverage.
A **Week 0 – Setup** list (plan Steps A–D: NetAcad, Packet Tracer, Jeremy's files, Anki,
Cisco U.) has category `setup` and counts toward nothing.

Sample (Week 5 – VLANs and 802.1Q, domain 2):
`w05-video-day16`, `w05-video-day17`, `w05-reading-netacad-vlans`,
`w05-practice-create-vlans`, `w05-practice-access-ports`, `w05-practice-trunks`,
`w05-practice-native-vlan`, `w05-subnetting`, `w05-anki`.

## Stories

### Sprint 1 — Walking skeleton

**S-01 Repo & CI foundation** · Must · 3
- AC1: On every PR, GitHub Actions runs static checks, unit, integration and e2e (build + Playwright) as parallel jobs; all must pass to merge; total wall time ≤ 10 min.
- AC2: `main` is protected: PR + passing checks, linear history, no force-push.
- AC3: Dependabot (weekly, grouped), CodeQL, secret scanning + push protection are on.
- AC4: `.env.example`, `docker compose` Postgres 17, `pnpm db:migrate` and `pnpm db:seed` let a fresh clone run locally in ≤ 5 commands (README).
- AC5: PR template includes the Review log table; branch names follow `feat|fix|chore/S-xx-short-name`.

**S-02 Environments, release pipeline & runbook** · Must · 5
- AC1: Every PR gets a Vercel preview (Deployment Protection on) using the shared, seeded `preview` database, which never contains production data; the preview build applies migrations to it. Each merge to `main` updates the stable **staging** URL.
- AC2: Production deploys only through the manually triggered `release` workflow (Vercel Git auto-deploy for `main` disabled): build → snapshot DB → migrate → deploy → smoke; a failed smoke triggers `vercel rollback` and opens an `incident` issue.
- AC2b: The bootstrap production release (sign-in skeleton) is live by the end of Sprint 1, so `oAuthProxy` preview sign-in works.
- AC3: CI fails a PR whose migration contains a destructive statement (`DROP`, `RENAME`, type change) without an approved `contract` label.
- AC4: `docs/runbook.md` covers deploy, rollback, re-promote after rollback, restore from backup, and secret rotation.

**S-03 Sign in, only Sergio** · Must · 5
- AC1: Not signed in → any page redirects to `/sign-in`.
- AC2: Signing in with the allow-listed GitHub account (numeric id) lands on Today; this works on production and on preview URLs.
- AC3: Any other GitHub account is refused, no user row is created, and the attempt is logged.
- AC4: Session cookie is `HttpOnly`, `Secure`, `SameSite=Lax`; sign-out revokes the session server-side.
- AC5: Every server action rejects a call without a valid allow-listed session (integration test per action asserts the error result and that no row changed).

**S-04 Curriculum as data** · Must · 2
- AC1: Week 0 + all 24 weeks are in `src/content/curriculum.ts` following the content rules above, validated by a Zod schema in a unit test.
- AC2: Domain weights sum to 100; every item in weeks 1–20 has a `domainId` 1–5; `setup` and `integration` items have none; item ids are unique.
- AC3: A snapshot test of the id list fails if an id is removed or renamed, unless `docs/content-changes.md` records the change.

**S-05 Today view** · Must · 2
- AC1: Shows the plan week for today, computed from `plan_start` in the user's time zone (both from Settings, created by S-20).
- AC2: Before the start: "Starts in N days" + Week 0 setup list; after Week 24: completion summary.
- AC3: Countdown to the exam date (default from 01 §8).
- AC4: Empty states for no progress yet; usable at 360 px and 1440 px; passes the a11y checklist (04 §4).
- AC5: Each signed-in day records one `daily_visit` row (for the weekly-use metric).

**S-20 First-run onboarding** · Must · 1
- AC1: On first sign-in, a one-screen form confirms time zone (pre-filled from the browser), plan start (default Mon 2027-01-04), exam date (default Fri 2027-06-18) and weekly goal (default 360 min), then creates the `settings` row and the first `weekly_goal` row.

### Sprint 2 — Track and log

**S-06 Settings** · Should · 2
- AC1: Edit exam date, plan start, weekly goal, time zone (validated against `Intl.supportedValuesOf('timeZone')`).
- AC2: Exam date before plan start is rejected with a clear message.
- AC3: A goal change applies from the current week forward; past weeks keep the goal they had.

**S-08 Tick checklist items** · Must · 5
- AC1: Ticking persists immediately (optimistic UI) and shows on another device after reload.
- AC2: If the save fails, the tick reverts and an `aria-live` error message is announced.
- AC3: Unticking deletes the progress row (no history kept).
- AC4: Fully keyboard-operable; touch targets ≥ 44 px.

**S-09 Domain coverage & plan progress** · Must · 3
- AC1: Coverage per domain = completed items with that `domainId` / all items with that `domainId`.
- AC2: Weighted coverage = Σ(domain coverage × exam weight); plan progress = completed / all items in weeks 1–24.
- AC3: Unit-tested with fixtures for 0%, 100% and mixed-domain weeks. Labelled "Coverage", not "Readiness".

**S-11 Log a study session** · Must · 3
- AC1: From Today: tap **Log** → tap a block type (Theory / Lab / Consolidation) → tap a duration preset (30/60/90/120, or custom) → **Save**. Date defaults to today with a **Yesterday** chip and a date picker.
- AC2: Server validates 1–600 min, date not in the future, note ≤ 500 chars.
- AC3: On a failed save the form keeps its contents and offers Retry.
- AC4: The session counts toward the plan week of its date.

**S-13 Weekly hours vs goal** · Must · 2
- AC1: Today shows minutes logged vs that week's goal (progress bar + text); weeks run Mon–Sun local.

**S-21 Nightly backup & restore rehearsal** · Must · 2
- AC1: A nightly GitHub Action dumps the production DB, encrypts it with `age` to Sergio's public key and keeps it 30 days as an artifact; failures open an issue.
- AC2: A restore of the latest dump into a scratch Neon branch is rehearsed and documented in the runbook.

### Sprint 3 — Momentum, MVP v1.0

**S-12 Edit / delete sessions** · Must · 2
- AC1: Edit or delete any session from a list; delete asks for confirmation in an accessible dialog (focus trapped and restored).

**S-14 Streaks** · Must · 3
- AC1: A week is **hit** when its logged minutes ≥ that week's goal. *Goal streak* = consecutive hit weeks up to last week, plus the current week once it is hit.
- AC2: *Session streak* = consecutive weeks with ≥ 3 sessions (matches the 3-block method; no daily streak, so the plan's rest days don't break it).
- AC3: The curriculum may set a lower goal for a week (Week 24 = exam week, 120 min). One **freeze** per calendar month is applied automatically to the first missed week of that month, keeping both streaks alive; the UI shows when a freeze was used.
- AC4: Unit tests cover time-zone and DST boundaries, sessions edited into past weeks, goal changes, and empty history.

**S-15 Pace** · Must · 2
- AC1: Expected items = items in fully elapsed weeks + (days elapsed in current week ÷ 7) × current week's items.
- AC2: Shown as "N items (≈ X weeks) ahead / behind" or "On track" when within ±25% of the current week's items; status is in text, not colour alone.
- AC3: Before the start it shows "Not started"; after Week 24 it shows final completion.

**S-07 Week browser** · Should · 2
- AC1: Open any week (0–24); current week highlighted; past weeks show completion %.

**S-10 Installable PWA shell** · Should · 3
- AC1: Manifest + icons; installable on Android/iOS home screen and desktop.
- AC2: If offline, the last-loaded pages show read-only with an "Offline" banner; writes are disabled with an explanation.

### Sprint 4 — Scores, weak topics, export

**S-16 Record a score** · Must · 3
- AC1: Record kind (quiz / lab / mock / subnetting), week (1–24), domain (optional for mock), score and max (0 ≤ score ≤ max, max > 0), date, note.
- AC2: Edit and delete scores; validated server-side.

**S-17 Score history per domain** · Should · 3
- AC1: Per domain, rolling average of the last 5 scores as % and a sparkline with a text alternative.

**S-18 Weak topics** · Should · 2
- AC1: Lists up to 3 domains with the lowest rolling average, plus any domain with zero scores whose items' weeks have all passed; each links to the weeks containing that domain's items.

**S-19 Export my data** · Should · 3
- AC1: Download all my data (settings, progress, sessions, scores) as JSON from Settings; file round-trips through a schema test.

### Backlog (re-prioritised at each review)

- B-01 Offline logging queue with background sync.
- B-02 Reminders for the 3 planned blocks (Web Push; iOS 16.4+ home-screen PWA).
- B-03 Anki review-count import (CSV) for a retention trend.
- B-04 Subnetting quick-drill with timing.
- B-05 Import data from JSON export.
- B-06 Mock-exam readiness score combining coverage + scores.

## Definition of Ready

User value, testable AC, estimate ≤ 5 (else split), UI sketch if it touches UI, no open
dependency, content rules applied if it touches the curriculum.

## Definition of Done

See [04-process-and-quality.md §4](04-process-and-quality.md#4-definition-of-done).
