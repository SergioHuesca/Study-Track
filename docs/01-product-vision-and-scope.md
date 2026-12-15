# 01 · Product vision and MVP scope

Status: **Draft for Product Owner approval** (Sprint 0, revised after 3-reviewer review)
Product Owner: Sergio · Delivery team: Claude agents (see [04-process](04-process-and-quality.md))

## 1. Problem

Sergio is preparing for the Cisco CCNA 200-301 v2.0 exam with a 24-week self-study plan
(Jan 4 – Jun 20, 2027, 6 h/week, 144 h total, $0 study budget). The plan lives in a Markdown
file. Nothing tells him, at a glance, *where he is*, *whether he is on pace*, *what is weak*,
or rewards him for showing up. Side projects die from loss of momentum, not lack of content.

## 2. Vision

> A personal, plan-aware study cockpit that opens instantly on laptop and phone, shows
> "this week" in one tap, and makes progress visible enough that skipping a session feels costly.

## 3. Users

One user: Sergio. Desktop (study sessions, labs) and mobile (quick logging, checking pace,
commute review). No multi-tenant features, no sharing, no social.

## 4. Success metrics (what "it works" means)

| Metric | Target | How measured |
| --- | --- | --- |
| Weekly use | App opened ≥ 3 days/week during the plan | `daily_visit` rows (one per local day, S-05) |
| Plan adherence | ≥ 20 of 24 weeks *hit* (minutes ≥ that week's goal, same rule as the streak) | Study log |
| Logging friction | Log a session in 4 taps (Log → type → duration → Save), ≤ 10 s on a phone | Manual QA on the preview (not automated timing) |
| Performance | Mobile Lighthouse Performance ≥ 90 (median of 3 runs, warm DB) | Lighthouse CI on preview |
| Reliability | No data loss; prod error rate < 1% of requests | Vercel logs / runtime errors |

## 5. MVP scope (must be live before Week 1, Mon **Jan 4, 2027**)

The curriculum is the source of truth and ships **as versioned, typed data in the repo**
(`src/content/curriculum.ts`), generated from `plan_maestro_de_estudio_ccna_enero_junio_2027.md`:
24 weeks → topics, video days, readings, practice items, and the 5 v2.0 exam domains with weights
(25 / 25 / 20 / 20 / 10 %).

**In scope (MVP v1.0, Sprints 1–3; must-ship line in 02)**

1. **Private access** — only Sergio's GitHub account can sign in; everyone else is refused.
2. **Today view** — current plan week from the date, its checklist, hours logged vs. the
   week's goal, exam countdown; Week 0 setup list before Jan 4.
3. **Weekly checklist** — tick plan items; progress syncs across devices.
4. **Domain coverage** — % of plan items done per exam domain, weighted by the exam weights,
   plus overall plan progress. (Called *coverage*, not *readiness*: it measures what was
   studied, not what was learned. Scores in Sprint 4 add the second signal.)
5. **Study-session log** — log a block (Theory / Lab / Consolidation) in 4 taps; edit/delete.
6. **Momentum** — goal streak (consecutive weeks reaching the weekly goal), session streak
   (consecutive weeks with ≥ 3 sessions, matching the 3-block method), and a pace indicator
   in items/weeks ahead or behind the calendar.
7. **Installable web app (PWA)** — home-screen icon on phone, own window on desktop; read-only
   when offline.

**Next (Sprint 4, first week of the plan)**

8. **Scores & weak topics** — quiz, lab, mock and subnetting scores per week/domain;
   weakest domains surfaced.
9. **Export my data** (JSON) — user-facing backup on top of the nightly DB backup.

**Out of scope for now (backlog, re-prioritised each sprint review)**

- Offline logging with background sync (MVP needs a connection to write).
- Push / email reminders for the planned blocks.
- Anki stats import, subnetting drill, flashcards inside the app.
- Editing the curriculum in the UI (changes go through a PR to the content file).
- Native iOS/Android apps, multi-user, social features, AI features.

## 6. Why a custom web app (and not Notion + Anki)

Generic tools don't know the plan, the domain weights, or the week calendar, so pace and
domain coverage would be maintained by hand. A web app built on the plan computes them.
Anki stays the flashcard tool; we do not rebuild it.

## 7. Constraints

- **Cost:** $0. Vercel Hobby (personal, non-commercial), Neon Free Postgres, GitHub Free.
  Any paid resource needs Sergio's explicit approval first.
- **Timeline:** MVP live by **Sun Jan 3, 2027**; ~3 weeks of calendar time.
- **Repo is public** (GitHub `SergioHuesca/Study-Track`): no secrets or personal data in git.

## 8. Decisions needed from Sergio (see PR description)

1. **Sign-in:** GitHub account, allow-listed by numeric id (recommended), or email magic link.
2. **UI language:** English UI with the Spanish plan content as written (recommended), or all Spanish.
3. **Time zone:** needed for weeks and streaks (e.g. `America/Mexico_City`, `Europe/Madrid`).
4. **Exam date default:** Fri **Jun 18, 2027** (Week 24), editable in Settings.
5. **Review intensity:** keep 3 reviewers on every gate as requested, or the risk-tiered
   mode in 04 §1 (recommended for the Jan 3 deadline).
6. **Repo visibility:** keep public (free CodeQL and secret scanning; no data in git) or private.
