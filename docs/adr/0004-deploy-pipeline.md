# ADR 0004 — Deploy pipeline (S-02)

- Status: Accepted (Sprint 1)
- Date: 2026-12-16
- Deciders: Sergio (PO), architect agent, DevOps and security reviewers

## Context

S-02 needs previews on a fake-data database, a stable staging URL, and production deploys
that only happen through a reviewed, approved release with a snapshot and a rollback.
Setup facts (Dec 16): Neon project `study-track` in AWS Singapore (no Tokyo region), default
branch `production`; Vercel Hobby project `study-track` under team `sergio-5657`.

## Decisions

1. **Builds run on Vercel** (`vercel deploy`, not `--prebuilt`). Sensitive env vars can't be
   pulled to a CI runner, and remote builds keep one build path for all environments.
2. **`vercel.json`** sets `regions: ["sin1"]`, disables Git auto-deploys for `main`, and runs
   `scripts/ops/vercel-build.ts`, which migrates and seeds the `preview` database only on
   preview builds. Production builds never touch a database.
3. **`preview` is a schema-only root branch** of the default branch (Neon `init_source:
   schema-only`): it starts with the schema and no production rows.
4. **Bootstrap is idempotent** and creates only missing Vercel env vars (no upsert), so a
   re-run never rotates secrets. Values are generated on the runner and masked.
5. **The automation bypass secret is created and read through the Vercel API** at run time,
   so it is not stored in GitHub.
6. **Release** = record live deployment → Neon snapshot branch (`pre-release-*`, newest 3
   kept; Free allows 10 branches) → migrate over a direct connection → `vercel deploy --prod`
   → smoke (`/api/health`, `/sign-in`, `/` redirect) → on failure `vercel rollback` to the
   recorded deployment and open an `incident` issue.
7. **Migration guard** in CI flags `DROP`, `RENAME`, type changes, `SET NOT NULL`, `TRUNCATE`
   and `DELETE FROM` in changed migrations unless the PR carries the `contract` label.

## Consequences

- + No long-lived bypass secret in GitHub; secrets never printed.
- + One approval (the `production` environment) gates every production change.
- − Secrets are repository-level, so any workflow on any branch could read them. Mitigated by
  branch protection and a single trusted contributor; follow-up: move them into the
  `production` environment (needs Sergio to re-enter 3 values).
- − Remote builds make staging and release depend on Vercel's builder; the CLI is pinned.
