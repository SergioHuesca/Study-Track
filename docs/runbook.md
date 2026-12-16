# Runbook

Everything here runs from GitHub (Actions tab) unless it says otherwise. Production changes
wait for Sergio's approval on the `production` environment.

| What | Where |
| --- | --- |
| Production | https://study-track-orcin-theta.vercel.app |
| Staging (protected) | https://study-track-staging-sergio.vercel.app |
| Vercel project | https://vercel.com/sergio-5657/study-track |
| Neon project | https://console.neon.tech/app/projects/morning-thunder-35920317 |

## First-time setup (bootstrap)

Prerequisites: `docs/setup/one-time-setup.md` done (8 repository secrets).

Run it right after the pipeline PR merges. Until then the staging run and PR preview builds
fail, because Vercel has no environment variables yet.

1. Actions → **bootstrap** → Run workflow (branch `main`, keep *release* ticked).
2. The *Set up environments* job creates the Neon `preview` branch (emptied once, then
   migrated from zero), every missing Vercel env var and the automation bypass secret, and
   migrates + seeds the preview database.
3. The *Release* job waits for approval: open the run → **Review deployments** → approve
   `production`.
4. Re-run the failed **staging** run (or push to main) so staging picks up the new env vars.

Inputs: *release* (default on) chains a production release; *reset_preview* (default off)
empties and re-seeds the preview database. Re-running bootstrap is safe: it never
overwrites an existing env var.

## Deploy to production (release)

After Sergio accepts the sprint on staging:

1. Actions → **release** → Run workflow (branch `main`) → approve `production`.
2. The job:
   1. records the deployment production serves now (the rollback target);
   2. builds a production deployment **without** the domain (`--skip-domain`), so a broken
      build changes nothing;
   3. snapshots the database (`pre-release-r<run>-<attempt>-<sha>`) and migrates it;
   4. smoke-tests the new deployment on its own URL, then promotes it and smoke-tests the
      production URL;
   5. prunes old snapshots (keeps 3) only after success.
3. If a step fails or the run is cancelled, it opens an `incident` issue. It rolls back
   only if the promote step started; before that the domain never moved.

## Failed release

1. Open the `incident` issue and the linked run; find the failing step. The issue says
   whether promote ran and how the rollback went.
2. Failed **before promote** (build, snapshot, migrate, first smoke): production still
   serves the old deployment. If the migration ran, the old code runs on the new schema,
   which expand/contract keeps safe. Fix forward in a PR and release again.
3. Failed **at or after promote**: if *Rollback: success*, production is back on the
   previous deployment. If the rollback failed or was skipped (first release), roll back
   by hand (next section).
4. Only if the old code can't work with the migrated schema (should not happen with
   expand/contract), restore the database (below).
5. After a rollback, the next **release** run promotes explicitly, so no manual
   re-promote is needed.

## Roll back by hand

Vercel dashboard → Deployments → the previous production deployment → **Instant
Rollback** (Hobby allows the immediately previous one), or `vercel rollback <url>`.

After a rollback Vercel stops assigning the production domain automatically. That doesn't
affect **release**, which always promotes explicitly. To put a specific deployment back
without a release, open it in the dashboard → **Promote**.

## Restore the database from a snapshot

Each successful release keeps the 3 newest `pre-release-*` branches (copy-on-write, no
extra storage until data diverges).

Restoring loses every write made after the restore point (check-ins since the release).
Prefer the most recent point that is still good:

- **Point in time** (Neon Free keeps a short history window, about 6 h): Neon console →
  Branches → `production` → **Restore** → *From history* → a timestamp just before the
  migration. Loses the least.
- **Snapshot**: same screen → *From another branch* → the `pre-release-*` branch of the
  failed release.

Then:

1. Neon keeps the replaced state as a backup branch (`production_old_<timestamp>`). Copy
   any writes you need from it, then delete it: Neon Free allows 10 branches and releases
   need room for snapshots.
2. The restore keeps the endpoint, so `DATABASE_URL` doesn't change.
3. Check production (sign in, spot-check the data) and note in the incident issue which
   point was used and what was lost.

## Reset the preview database

Previews and staging share the `preview` branch with fake data. If an abandoned PR left it
with a migration main doesn't have:

Run **bootstrap** with *reset_preview* ticked and *release* unticked. It empties the
`preview` branch (the command refuses any branch that is Neon's default, i.e. production),
migrates it from zero and seeds it. Then redeploy staging (re-run the latest **staging**
run).

## Destructive migrations (contract)

CI blocks a PR whose new migration drops, renames, retypes, tightens or rewrites data (DROP,
RENAME, TYPE, SET NOT NULL, a NOT NULL column without a default, UPDATE, DELETE, TRUNCATE).
It also blocks edits to an existing migration file and a journal entry dated before main's
newest (drizzle would skip it silently); regenerate the migration on top of main instead.
Ship it as expand/contract instead (docs/03, Migrations). When a contract step is truly
needed and the code that used the old structure is already released, add the `contract`
label to the PR after review.

## Rotate secrets

| Secret | How |
| --- | --- |
| `VERCEL_TOKEN` (expires yearly) | Vercel → Account → Tokens → create a new one → update the GitHub secret → delete the old token. |
| `NEON_API_KEY` | Neon → Organization settings → API keys → create → update the GitHub secret → revoke the old key. |
| `OAUTH_GITHUB_CLIENT_SECRET` | GitHub → Developer settings → Study-Track → generate a new secret → update the GitHub secret → in Vercel delete `GITHUB_CLIENT_SECRET` (Production and Preview) → run **bootstrap** with *release* unticked → redeploy (below) → delete the old secret. |
| `BETTER_AUTH_SECRET`, `OAUTH_PROXY_SECRET` | Delete the variable in Vercel (that target) and run **bootstrap** with *release* unticked; it generates a new value. Rotating `BETTER_AUTH_SECRET` signs everyone out. Then redeploy (below). |
| Automation bypass | Vercel → Project → Deployment Protection → Protection Bypass for Automation → revoke; the next workflow run creates a new one. |
| Database password | Neon → Branch → Roles → reset password, then delete `DATABASE_URL` for that target in Vercel and run **bootstrap**. |

"Redeploy" after a rotation: env vars apply only to new builds. For production, Vercel
dashboard → Deployments → the current production deployment → **Redeploy** (same code, new
values); for staging, re-run the latest **staging** run.
