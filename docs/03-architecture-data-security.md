# 03 · Architecture, data and security

Status: **Draft for Product Owner approval** (Sprint 0, revised after 3-reviewer review)

## 1. Tech stack

| Concern | Choice | Why |
| --- | --- | --- |
| Framework | **Next.js 16.x (App Router), React, TypeScript strict** | One codebase for desktop + mobile web; first-class on Vercel; Server Actions remove a separate API layer. Pin to the latest patched 16.x (a security release is announced for Dec 2026). |
| Styling / UI | Tailwind CSS + accessible headless primitives (Radix-based) | Fast, consistent, mobile-first, accessible by default. |
| Database | **Neon Postgres (Free plan)**, Postgres 17 | $0, no card, serverless driver, branches. |
| ORM / migrations | Drizzle ORM + drizzle-kit SQL migrations | Typed queries; plain SQL migrations reviewed in PRs. |
| Auth | **Better Auth** with GitHub OAuth, single-user allow-list, `oAuthProxy` plugin for previews | Auth.js is now maintained under Better Auth; sessions live in our DB; no paid vendor. |
| Validation | Zod (shared by forms and server actions; also env vars) | One schema = client hints + server enforcement. |
| Tests | Vitest, Testing Library, Playwright, axe-core | See 04 §2. |
| Lint/format | ESLint (Next config) + Prettier, `tsc --noEmit` | Standard Next tooling. |
| Package manager | pnpm, Node 24 LTS (`.nvmrc`, `engines`) | Reproducible, fast CI cache. |
| Hosting | Vercel Hobby (Node runtime) | Account exists; $0 for personal, non-commercial use. |

## 2. System overview

```
 Phone / Laptop browser (PWA)
        │  HTTPS
        ▼
 Vercel ── Next.js App Router
        ├─ Server Components  (read: progress, sessions, scores)
        ├─ Server Actions     (write)  ← requireUser() + Zod on every call
        ├─ /api/auth/*        (Better Auth: GitHub OAuth, sessions; oAuthProxy on prod)
        └─ proxy.ts           (UX redirect to /sign-in + per-request CSP nonce; not an auth boundary)
        │  TLS, Neon serverless driver
        ▼
 Neon project
   ├─ main     ← production only
   └─ preview  ← independent root branch, seeded fake data, shared by all previews
 CI: ephemeral Postgres 17 container per run

 Repo content: src/content/curriculum.ts  (Week 0 + 24 weeks, items, domains — versioned in git)
```

Rendering: dynamic per request for user data (no shared caching of private data); static
assets cached at the edge.

### Code layout

```
src/
  app/        routes: (auth)/sign-in, (app)/today, weeks/[n], log, scores, settings, onboarding
  content/    curriculum.ts, domains.ts, schema.ts (Zod)
  domain/     pure logic: plan-calendar, coverage, streaks, pace, scores — no I/O, injected clock
  server/     db/ (schema, migrations), auth.ts, repositories/, actions/ (auth → validate → repo → revalidate)
  ui/         components
  env.ts      Zod-validated environment
tests/        integration/ (actions + DB), e2e/ (Playwright), fixtures/
scripts/      seed.ts, backup/, check-migrations.ts
```

Rule: `domain/` imports nothing from `server/` or `app/` (ESLint `no-restricted-imports`).

## 3. Data model (Postgres)

The curriculum is **not** in the DB; progress rows reference stable item ids from the content file.
All `user_id` columns are `text` (Better Auth ids are text) with `ON DELETE CASCADE`.
Enumerations are `text` + `CHECK` (enum values are hard to remove under expand/contract).

```
user, session, account, verification   (Better Auth managed; GitHub id = account.account_id)
user.github_id    text, added via Better Auth additionalFields, filled from the GitHub profile

settings       user_id PK/FK, exam_date date, plan_start date, time_zone text, updated_at
weekly_goal    user_id FK, effective_from date, goal_min int CHECK 30..3000,
               PK(user_id, effective_from)        -- goal history: past weeks keep their goal
item_progress  user_id FK, item_id text, completed_at timestamptz, PK(user_id, item_id)
                                                   -- untick = delete row
study_session  id uuid PK, user_id FK, local_date date, minutes int CHECK 1..600,
               block_type text CHECK IN (theory, lab, consolidation), note text ≤ 500,
               created_at, updated_at;  INDEX(user_id, local_date)
streak_freeze  user_id FK, week_start date, PK(user_id, week_start)
score          id uuid PK, user_id FK, local_date date, kind text CHECK IN (quiz, lab, mock, subnetting),
               week smallint CHECK 1..24, domain smallint NULL CHECK 1..5, score numeric, max numeric,
               CHECK (max > 0 AND score BETWEEN 0 AND max), note text ≤ 500, created_at, updated_at;
               INDEX(user_id, domain, local_date)
daily_visit    user_id FK, local_date date, PK(user_id, local_date)
```

- Study dates are **local calendar dates** computed with the user's time zone at write time;
  week math runs on dates, avoiding DST/UTC off-by-one bugs. A week's goal is the
  `weekly_goal` row in effect on its Monday, unless the curriculum sets a lower goal for that week.
- `item_id` and `domain` are validated against the content file with Zod; `time_zone`
  against `Intl.supportedValuesOf('timeZone')`.
- Every table carries `user_id`: all queries are scoped by it.
- Migrations: forward-only, **expand/contract**; CI rejects destructive SQL without a `contract` label (S-02).
  A contract migration ships only in a release *after* the release that stopped using the old
  column; rolling back past a contract release means restoring the pre-migration snapshot (runbook).

### Backups

- **Nightly** GitHub Action runs `pg_dump` of `main`, encrypts it with `age` to Sergio's public
  key, and stores it as a 30-day artifact (the repo is public, so dumps are never stored
  unencrypted). A restore is rehearsed once in Sprint 2 and documented in the runbook.
- Before every production migration, the release job creates a Neon snapshot branch.
- Neon Free point-in-time restore covers ~6 h; S-19 export is a user-facing extra copy.

## 4. Security (lightweight STRIDE)

Assets: study data (low sensitivity), the GitHub identity link, DB credentials, Vercel/GitHub tokens.

| Threat | Mitigation |
| --- | --- |
| Someone else signs in | GitHub OAuth only. Sign-up stays technically open, but Better Auth's `databaseHooks.user.create.before` refuses any profile whose **numeric GitHub id** (mapped via `mapProfileToUser` into `user.github_id`) is not in `ALLOWED_GITHUB_IDS`. Account linking by email is disabled. `requireUser()` re-checks the id against the allow-list on every request, so removing it from the env revokes access. |
| Unauthenticated writes | `proxy.ts` is only a UX redirect. **Every** Server Action calls `requireUser()` and scopes queries by `user_id`; integration tests assert each action returns its auth error and changes nothing without a session. Custom route handlers (e.g. export) check the session *and* the `Origin` header. |
| CSRF | Server Actions' built-in Origin check; `SameSite=Lax` cookies; OAuth `state` via Better Auth. |
| XSS | React escaping, no `dangerouslySetInnerHTML`. CSP set in `proxy.ts` with a per-request nonce for scripts (`script-src 'nonce-…' 'strict-dynamic'`), `style-src 'self' 'unsafe-inline'` (Radix uses inline style attributes), `frame-ancestors 'none'`, `object-src 'none'`, `base-uri 'none'`. Plus HSTS, `X-Content-Type-Options`, `Referrer-Policy`. |
| Injection | Drizzle parameterised queries only; Zod on every input; length limits. |
| Secrets leak (public repo) | Secrets only in Vercel env and GitHub environment secrets; `.env*` git-ignored; secret scanning + push protection; gitleaks in CI. Vercel **Fork Protection** on and build logs/source protected. Preview secrets (`OAUTH_PROXY_SECRET`, bypass token) never exposed to fork PR builds. |
| Supply chain | Lockfile + `--frozen-lockfile`; Dependabot grouped weekly; CodeQL; `pnpm audit --prod --audit-level=high` on PRs and nightly; Actions pinned to commit SHAs; least-privilege `permissions:`. |
| Preview exposure | Previews use the `preview` branch (fake seeded data, never prod data) and Vercel Deployment Protection. |
| Test backdoor | **No test-only auth code in the app.** E2E tests mint a session by inserting a `session` row and signing the cookie with the *test environment's* secret in the runner (04 §2). |
| Abuse / brute force | OAuth only (no passwords); Vercel Firewall defaults; Better Auth rate limiting with **database storage** (in-memory counts don't work across serverless instances). |
| GitHub account takeover | Sergio keeps GitHub 2FA on. Sessions expire after 30 days (rolling) and can be revoked from Settings. |

Privacy: no analytics or third-party trackers. Logs never contain notes, tokens or cookies.

## 5. Environments & config

| Env | URL | DB | Deploy trigger |
| --- | --- | --- | --- |
| Local | localhost:3000 | Docker Postgres 17 (`docker compose up`) | `pnpm dev` |
| CI | — | Postgres 17 service container, pinned image | every PR / push |
| Preview | `*.vercel.app`, Deployment Protection on | Neon `preview` branch (schema-only root branch); preview build runs migrate + seed (only when `VERCEL_ENV=preview`) | every PR (Vercel Git) |
| Staging | `study-track-staging-sergio.vercel.app` alias, protected | Neon `preview` | every green push to `main` (`staging` workflow) |
| Production | `study-track-orcin-theta.vercel.app` (custom domain optional, paid → ask) | Neon default branch (`production`) | `release` workflow, run after Sergio accepts the sprint |

Region: Neon has no Tokyo region, so the database is in AWS Singapore and Vercel functions
run in `sin1` next to it (ADR 0004).

**Preview sign-in:** a GitHub OAuth app accepts one callback host, and preview hosts change per
deployment. Better Auth's `oAuthProxy` plugin routes the GitHub callback through production
and hands the result back to the preview, which creates its own session in the preview DB.
Requires `OAUTH_PROXY_SECRET` (shared prod/preview). Each deployment trusts its own URLs
(`VERCEL_URL`, `VERCEL_BRANCH_URL`); previews also trust the staging alias via
`AUTH_TRUSTED_ORIGINS`, and wildcards are rejected. Production answers 404 on the
oAuthProxy completion endpoints (only previews serve them), so the shared secret can't be
used to mint a production session.
Automated tests on previews send Vercel's *Protection Bypass for Automation* header and a
runner-minted session cookie.

Env vars (validated at boot in `src/env.ts`; the app fails fast if one is missing):
`DATABASE_URL`, `BETTER_AUTH_SECRET`, `BETTER_AUTH_URL`, `GITHUB_CLIENT_ID`,
`GITHUB_CLIENT_SECRET`, `ALLOWED_GITHUB_IDS`, `OAUTH_PROXY_SECRET`, and on previews
`AUTH_TRUSTED_ORIGINS`. `/api/health` also reads Vercel's `VERCEL_AUTOMATION_BYPASS_SECRET`
system variable to decide whether to query the database.
The `bootstrap` workflow sets them in Vercel (`scripts/ops/env-plan.ts`); see `docs/runbook.md`.

Free-tier limits to watch: Neon Free ≈ 100 CU-hours/month, compute suspends after 5 min idle
(first request after idle is slower), 10 branches; Vercel Hobby is non-commercial only.

## 6. Observability

Vercel runtime logs + Speed Insights (free tier) for Web Vitals; structured logs
(`level`, `event`, `requestId`, no PII). Error boundary per route segment. Production
incidents are GitHub issues labelled `incident` (opened automatically by a failed release smoke).

## 7. Architecture Decision Records

ADRs live in `docs/adr/` (MADR format):
[0001 — Stack & hosting](adr/0001-stack-and-hosting.md),
[0002 — Preview environments & auth](adr/0002-preview-environments-and-auth.md).
