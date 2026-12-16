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
6. **Release** = record the deployment production serves (project `targets.production`) →
   `vercel deploy --prod --skip-domain` (build first; the domain doesn't move) → Neon
   snapshot branch (`pre-release-*`) → migrate over a direct connection → smoke the new
   deployment URL → `vercel promote` → smoke the production URL → prune snapshots to the
   newest 3 (Free allows 10 branches). On failure or cancel: `vercel rollback` only if
   promote started, and an `incident` issue that reports promote and rollback outcomes.
7. **Smoke** checks `/api/health`, `/sign-in` and the `/` redirect. The health endpoint
   runs its database query only for requests carrying the automation bypass secret
   (`x-health-check`, compared in constant time against Vercel's
   `VERCEL_AUTOMATION_BYPASS_SECRET` system variable); anyone else gets a static
   `{"ok":true}`, so the public endpoint can't be used to burn Neon compute.
8. **Migration guard** in CI flags DROP (except DROP DEFAULT / DROP NOT NULL), RENAME, type
   changes, SET NOT NULL, NOT NULL columns without a default, UPDATE, DELETE and TRUNCATE in
   new migrations after stripping comments, strings, quoted identifiers and `$$` bodies,
   unless the PR carries the `contract` label. It also fails on edits to existing
   migration files and on journal dates older than main's newest. `scripts/migrate.ts`
   holds a Postgres advisory lock so concurrent runs serialize.
9. **Auth origins:** no wildcard trusted origins (a `study-track-*-<team>` pattern also
   matches a team whose slug ends in ours). Production refuses the oAuthProxy completion
   endpoints, which only previews legitimately serve; otherwise a preview holding the
   shared `OAUTH_PROXY_SECRET` could mint a production session.
10. **Staging** only moves its alias if the run's commit is still the head of `main`.

## Consequences

- + No long-lived bypass secret in GitHub; secrets never printed.
- + One approval (the `production` environment) gates every production change.
- − Secrets are repository-level, so any workflow on any branch could read them. Mitigated by
  branch protection and a single trusted contributor; follow-up: move them into the
  `production` environment (needs Sergio to re-enter 3 values).
- − Remote builds make staging and release depend on Vercel's builder; the CLI is pinned.
- − Secrets are in the job environment during `pnpm install`, so a compromised dependency
  install script could read them. Mitigated by the frozen lockfile, pinned versions and
  Dependabot; accepted for now.
- − Vercel **Git Fork Protection** must stay on (Project → Settings → Git), so a fork's PR
  never builds with preview secrets.
