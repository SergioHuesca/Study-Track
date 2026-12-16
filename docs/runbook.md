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

1. Actions → **bootstrap** → Run workflow (branch `main`).
2. The *Set up environments* job creates the Neon `preview` branch, every missing Vercel env
   var, the automation bypass secret, and migrates + seeds the preview database.
3. The *First release* job waits for approval: open the run → **Review deployments** →
   approve `production`.

Re-running bootstrap is safe: it never overwrites an existing env var.

## Deploy to production (release)

After Sergio accepts the sprint on staging:

1. Actions → **release** → Run workflow (branch `main`) → approve `production`.
2. The job records the live deployment, snapshots the database (`pre-release-r<run>-<sha>`),
   migrates, deploys, and smoke-tests.
3. If any step after the deploy fails, it rolls back to the recorded deployment and opens an
   `incident` issue.

## Failed release

1. Open the `incident` issue and the linked run; find the failing step.
2. If the rollback step ran, production is back on the previous deployment. Check
   `/api/health` returns `{"ok":true}`.
3. If the **migration** ran and the old code can't work with the new schema (should not
   happen with expand/contract), restore the database (below).
4. Fix forward in a PR, then release again. Re-promote first (next section).

## Roll back by hand

`vercel rollback` (or Vercel dashboard → Deployments → a previous production deployment →
**Instant Rollback**). Needs a Vercel token; easiest from the dashboard.

## Re-promote after a rollback

After a rollback Vercel stops assigning the production domain to new production deploys.
Once a fix is released, in the Vercel dashboard open that deployment → **Promote**
(or `vercel promote <deployment-url>`). The next `release` run then assigns normally.

## Restore the database from a snapshot

Each release keeps the 3 newest `pre-release-*` branches (copy-on-write, no extra storage
until data diverges). Neon Free also has about 6 h of point-in-time restore.

1. Neon console → Branches → `production` → **Restore** → choose the `pre-release-*` branch
   (or a timestamp). Neon keeps a backup branch of the state it replaced.
2. Check `/api/health`, then sign in and spot-check the data.
3. Note in the incident issue which snapshot was used.

## Reset the preview database

Previews and staging share the `preview` branch with fake data. If an abandoned PR left it
with a migration main doesn't have:

1. Neon console → Branches → delete `preview`.
2. Run **bootstrap** again (it recreates `preview` from the current production schema and
   seeds it), but **cancel** its release job.

   Note: a schema-only copy of a migrated production carries the tables but not drizzle's
   migration rows. If the next preview build fails on "already exists", in the Neon SQL
   editor on `preview` run `DROP SCHEMA public CASCADE; CREATE SCHEMA public; DROP SCHEMA IF
   EXISTS drizzle CASCADE;` and re-run the build.

## Destructive migrations (contract)

CI blocks a PR whose migration drops, renames, retypes or tightens existing structures.
Ship it as expand/contract instead (docs/03, Migrations). When a contract step is truly
needed and the code that used the old structure is already released, add the `contract`
label to the PR after review.

## Rotate secrets

| Secret | How |
| --- | --- |
| `VERCEL_TOKEN` (expires yearly) | Vercel → Account → Tokens → create a new one → update the GitHub secret → delete the old token. |
| `NEON_API_KEY` | Neon → Organization settings → API keys → create → update the GitHub secret → revoke the old key. |
| `OAUTH_GITHUB_CLIENT_SECRET` | GitHub → Developer settings → Study-Track → generate a new secret → update the GitHub secret **and** Vercel env `GITHUB_CLIENT_SECRET` (Production and Preview) → redeploy → delete the old secret. |
| `BETTER_AUTH_SECRET`, `OAUTH_PROXY_SECRET` | Delete the variable in Vercel (that target) and run **bootstrap**; it generates a new value. Rotating `BETTER_AUTH_SECRET` signs everyone out. Redeploy afterwards. |
| Automation bypass | Vercel → Project → Deployment Protection → Protection Bypass for Automation → revoke; the next workflow run creates a new one. |
| Database password | Neon → Branch → Roles → reset password, then delete `DATABASE_URL` for that target in Vercel and run **bootstrap**. |
