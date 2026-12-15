# ADR 0001 — Stack and hosting

- Status: Proposed (Sprint 0)
- Date: 2026-12-15
- Deciders: Sergio (PO), architect agent

## Context

One user needs a tracker on desktop and mobile with progress synced between devices, at $0,
hosted on Vercel, live in ~3 weeks, built and maintained by AI agents with strong test and
review gates.

## Options considered

1. **Next.js web app (PWA) + Neon Postgres + Better Auth on Vercel** — one codebase, server-side
   sync, all free tiers.
2. Local-first SPA (IndexedDB) with no backend — free and offline, but no cross-device sync
   without adding a sync service later; data lives in one browser.
3. Supabase (Postgres + Auth + RLS) — strong option, but adds a second platform/dashboard and
   its free projects pause after inactivity; Neon Postgres plus Better Auth keeps everything in one plain Postgres.
4. Native mobile app (React Native/Expo) + web — two delivery targets and store friction for
   a single user.

## Decision

Option 1. Next.js 16 (App Router, TypeScript strict), Tailwind, Drizzle + Neon Postgres,
Better Auth (GitHub OAuth allow-listed by numeric id), Vitest + Playwright, GitHub Actions,
Vercel Hobby.

## Consequences

- + Single deployable, typed end-to-end; isolated preview database for safe QA (ADR 0002).
- + Free; no vendor lock-in beyond Vercel hosting (Next.js and Postgres are portable).
- − Needs a connection to write (offline logging is backlog B-01).
- − Neon Free compute suspends after 5 min idle → first request after idle is slower.
- − Vercel Hobby is for non-commercial use only; fine for this personal project.
