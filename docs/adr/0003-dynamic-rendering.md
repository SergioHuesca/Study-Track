# ADR 0003 — Dynamic rendering, no Cache Components

- Status: Accepted (Sprint 1, S-03)
- Date: 2026-12-16

## Context

`create-next-app` for Next.js 16.5 enables `cacheComponents` and `partialPrefetching`.
Every Study-Track page shows private, per-user data, and the CSP needs a fresh nonce per
request (docs/03 §4), which requires dynamic rendering. With Cache Components on, every
session read must sit behind `<Suspense>` and pages need extra opt-outs.

## Decision

Turn `cacheComponents` and `partialPrefetching` off. The root layout reads `headers()`, so
every route renders per request and Next.js applies the nonce from `src/proxy.ts` to its scripts.

## Consequences

- + Simple mental model: no shared caching of private data, CSP works everywhere.
- − No static shell. For one user on Vercel this costs little; revisit if LCP suffers.
