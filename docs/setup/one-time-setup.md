# One-time setup (Sergio, about 20 minutes)

> Done on Dec 16, 2026. Kept as the record of what exists; see `docs/runbook.md` for operations.
> The bypass secret is no longer stored in GitHub: workflows create and read it through the Vercel API.
> Keep Vercel **Git Fork Protection** on (Project → Settings → Git; on by default), so pull
> requests from forks never build with preview secrets.

These steps need your accounts, so only you can do them. Everything stays on free plans.
After this, every deploy and database change runs from GitHub Actions.

Never paste any of these values into chat. Put them only where each step says.

## 1. Neon (database)

1. Sign up at <https://neon.com> (Free plan, no card).
2. Create a project:
   - Name: `study-track`
   - Postgres version: 17
   - Region: the one closest to Tokyo (AWS Asia Pacific)
3. Account settings → **API keys** → create a key named `study-track-github`.
4. Copy the **project ID** from Project settings.

Don't use the Neon integration inside Vercel. It copies production data into every preview, which the plan rules out (ADR 0002).

## 2. Vercel (hosting)

1. <https://vercel.com/new> → import `SergioHuesca/Study-Track`. Keep the defaults (Next.js, Hobby).
   - The first deploy may fail because env vars are missing. That's expected.
2. Project → Settings → **Deployment Protection**:
   - Keep *Vercel Authentication* on for previews.
   - *Protection Bypass for Automation*: nothing to do; the workflows create it.
3. Project → Settings → **General**: copy the **Project ID**.
4. Team / account settings: copy the **Team ID** (on Hobby it's your account ID).
5. Account settings → **Tokens**: create a token named `study-track-github`, scoped to your account. Set it to expire after 1 year.
6. Note your production URL. It looks like `https://study-track-<something>.vercel.app`.

## 3. GitHub OAuth app (sign-in)

<https://github.com/settings/developers> → **OAuth Apps** → **New OAuth App**, with:

- Application name: `Study-Track`
- Homepage URL: your production URL from step 2.6
- Authorization callback URL: `<production URL>/api/auth/callback/github`

Then generate a client secret and copy the **Client ID** and **Client secret**.

## 4. Store the values as GitHub secrets

1. Open <https://github.com/SergioHuesca/Study-Track/settings/environments>, create an environment named `production`, and add yourself as a **required reviewer**. Every production deploy then waits for your approval.
2. Open <https://github.com/SergioHuesca/Study-Track/settings/secrets/actions> and add these **repository secrets**:

| Secret | Value |
| --- | --- |
| `NEON_API_KEY` | Neon API key (1.3) |
| `NEON_PROJECT_ID` | Neon project ID (1.4) |
| `VERCEL_TOKEN` | Vercel token (2.5) |
| `VERCEL_ORG_ID` | Vercel team/account ID (2.4) |
| `VERCEL_PROJECT_ID` | Vercel project ID (2.3) |
| `OAUTH_GITHUB_CLIENT_ID` | OAuth client ID (3) |
| `OAUTH_GITHUB_CLIENT_SECRET` | OAuth client secret (3) |
| `PRODUCTION_URL` | Production URL (2.6), no trailing slash |

Then tell Claude in the project thread "secrets are in". A `bootstrap` workflow will then:

- create the `preview` database branch with seeded fake data
- generate the auth secrets
- set every Vercel environment variable
- run the first production deploy, which waits for your approval

## 5. Protect the repo (2 minutes)

Claude can't change repository settings, so please set these:

1. Go to <https://github.com/SergioHuesca/Study-Track/settings/branches>, then **Add branch ruleset** (or **Add rule**) for `main`:
   - Require a pull request before merging, with 0 approvals required (Claude merges reviewed PRs you approved in principle)
   - Require status checks to pass and the branch to be up to date. Checks: `Static checks`, `Unit tests`, `Integration tests`, `E2E tests`, `Build`, `CodeQL (JavaScript/TypeScript)`
   - Require linear history and conversation resolution
   - Block force pushes and deletions
2. Go to <https://github.com/SergioHuesca/Study-Track/settings/security_analysis> and turn on:
   - Secret scanning with **push protection**
   - Dependabot alerts and security updates
   - Private vulnerability reporting

## Why the values go here

- The repo is public, so secrets can never live in code.
- GitHub never passes repository secrets to pull requests from forks or to Dependabot runs.
- Production deploys also go through the `production` environment, which waits for your approval.
