# ADR 0002 — Preview environments and auth

- Status: Proposed (Sprint 0)
- Date: 2026-12-15
- Deciders: Sergio (PO), architect agent, security reviewer

## Context

Every story is demoed and accepted on a Vercel preview before production. Previews must:
(1) never expose production data, (2) let Sergio sign in, (3) let automated smoke, e2e and
Lighthouse runs reach signed-in pages, and (4) add no test backdoor to the app.

Facts that shaped this (checked Dec 2026):
- The Neon–Vercel integration creates preview branches as copy-on-write children of the
  default branch, so they would contain production data and auth sessions.
- A GitHub OAuth app redirects only to the host of its registered callback URL; preview
  hostnames change per deployment.
- Vercel Deployment Protection blocks automated requests unless they send the
  "Protection Bypass for Automation" secret.

## Decision

1. **Data:** no per-preview branching from production. One independent Neon root branch,
   `preview`, holds seeded fake data and is shared by all previews. Preview builds run
   migrations against it. CI uses an ephemeral Postgres container.
   (Trade-off: two open PRs with conflicting migrations would collide; acceptable with one
   developer stream; revisit if it happens.)
2. **Human sign-in on previews:** Better Auth `oAuthProxy` plugin through production.
3. **Automated sign-in:** the test runner inserts a `session` row for the seeded user and
   signs the cookie with that environment's `BETTER_AUTH_SECRET`; requests carry
   `x-vercel-protection-bypass`. No test code ships in the app.

## Consequences

- + Production data never leaves `main`; previews behave like production auth.
- + No E2E-only build; the tested artifact is the shipped artifact.
- − `OAUTH_PROXY_SECRET` and the preview DB secret must stay out of fork PR builds.
- − A preview migration that is later abandoned can leave the `preview` branch ahead;
  the runbook includes "reset preview branch from schema + seed".
