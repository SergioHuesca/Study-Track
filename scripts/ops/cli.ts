/**
 * Ops commands run by the bootstrap, release and staging workflows (S-02).
 * Usage: tsx scripts/ops/cli.ts <command> [args]
 */
import { randomBytes } from "node:crypto";
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { Client } from "pg";
import { mask, maskUrl, requireEnv } from "./api";
import { missingEnvVars, planEnvVars } from "./env-plan";
import {
  type Change,
  changedExisting,
  findDestructive,
  journalProblems,
} from "./migration-check";
import {
  connectionUri,
  createSnapshot,
  defaultBranch,
  ensurePreviewBranch,
  previewBranchOnly,
  pruneSnapshots,
} from "./neon";
import { smoke } from "./smoke";
import {
  createEnv,
  currentProductionDeployment,
  ensureAutomationBypass,
  listEnv,
} from "./vercel";

const secret = () => {
  const value = randomBytes(32).toString("base64url");
  mask(value);
  return value;
};

/** Empties the preview database. Refuses any branch that is Neon's default (production). */
async function resetPreview() {
  const branch = await previewBranchOnly();
  const url = await connectionUri(branch.id, { pooled: false });
  maskUrl(url);
  const client = new Client({ connectionString: url });
  await client.connect();
  try {
    await client.query(`BEGIN;
      DROP SCHEMA IF EXISTS drizzle CASCADE;
      DROP SCHEMA IF EXISTS public CASCADE;
      CREATE SCHEMA public;
      COMMIT;`);
  } finally {
    await client.end();
  }
  console.log(`Preview database on branch ${branch.name} emptied.`);
}

async function branchFor(target: string) {
  if (target === "production") return defaultBranch();
  if (target === "preview") return ensurePreviewBranch();
  throw new Error(`Unknown target "${target}" (production | preview)`);
}

const commands: Record<string, (args: string[]) => Promise<void>> = {
  /** Creates the preview branch and any missing Vercel env vars. Idempotent. */
  async "bootstrap-env"() {
    const production = await defaultBranch();
    const preview = await ensurePreviewBranch();
    const databaseUrl = {
      production: await connectionUri(production.id, { pooled: true }),
      preview: await connectionUri(preview.id, { pooled: true }),
    };
    maskUrl(databaseUrl.production);
    maskUrl(databaseUrl.preview);
    const githubClientSecret = requireEnv("OAUTH_GITHUB_CLIENT_SECRET");
    mask(githubClientSecret);

    const plan = planEnvVars({
      productionUrl: requireEnv("PRODUCTION_URL").replace(/\/$/, ""),
      stagingAlias: requireEnv("STAGING_ALIAS"),
      githubClientId: requireEnv("OAUTH_GITHUB_CLIENT_ID"),
      githubClientSecret,
      allowedGithubIds: requireEnv("ALLOWED_GITHUB_IDS"),
      databaseUrl,
      generated: {
        authSecret: { production: secret(), preview: secret() },
        oauthProxySecret: secret(),
      },
    });
    // A new schema-only branch has production's tables but no drizzle journal,
    // so it is emptied once and migrated from zero.
    if (preview.created) await resetPreview();
    const missing = missingEnvVars(plan, await listEnv());
    for (const e of missing) {
      await createEnv(e);
      console.log(`Set ${e.key} (${e.target}, ${e.type})`);
    }
    console.log(
      missing.length
        ? `Created ${missing.length} Vercel env vars.`
        : "Vercel env vars already complete.",
    );
  },

  /**
   * Runs a command with a direct DATABASE_URL for the target branch in its environment.
   * The URL lives only in that child process, never in the job environment or a file.
   * Usage: with-db <production|preview> -- <command> [args]
   */
  async "with-db"([target = "", sep, cmd, ...rest]) {
    if (sep !== "--" || !cmd)
      throw new Error(
        "Usage: with-db <production|preview> -- <command> [args]",
      );
    const branch = await branchFor(target);
    const url = await connectionUri(branch.id, { pooled: false });
    maskUrl(url);
    execFileSync(cmd, rest, {
      stdio: "inherit",
      env: { ...process.env, DATABASE_URL: url },
    });
  },

  /** Creates the Vercel automation bypass secret if missing (before any deploy). */
  async "ensure-bypass"() {
    mask(await ensureAutomationBypass());
    console.log("Automation bypass secret is in place.");
  },

  /**
   * Prints the deployment production serves now (a *.vercel.app host), for the workflow
   * to keep as the rollback target. Prints nothing if there is none yet.
   */
  async "production-deployment"() {
    const url = await currentProductionDeployment();
    if (url && /^[a-z0-9-]+\.vercel\.app$/.test(url)) console.log(url);
    else if (url) throw new Error("Unexpected production deployment host");
  },

  /** Snapshots production before a release migration. */
  async snapshot([label = ""]) {
    if (!/^[a-z0-9-]{1,40}$/.test(label))
      throw new Error("snapshot label must match [a-z0-9-]{1,40}");
    const branch = await createSnapshot(label);
    console.log(`Snapshot branch ${branch.name} created.`);
  },

  /** After a successful release: keeps the newest 3 snapshots (Neon Free has 10 branches). */
  async "prune-snapshots"() {
    const removed = await pruneSnapshots(3);
    console.log(
      removed.length ? `Pruned ${removed.join(", ")}.` : "Nothing to prune.",
    );
  },

  /**
   * Empties the preview database (never production) so migrations can run from zero.
   * Needed once after the schema-only branch is created, and to reset previews.
   */
  async "reset-preview"() {
    await resetPreview();
  },

  async smoke([url = ""]) {
    const bypass = await ensureAutomationBypass();
    mask(bypass);
    await smoke(url, bypass);
  },

  /**
   * Fails when a PR's migrations are destructive (unless labelled `contract`), edit an
   * existing migration, or carry a journal date drizzle would skip.
   */
  async "check-migrations"([base = "origin/main"]) {
    const dir = "src/server/db/migrations";
    const git = (...args: string[]) =>
      execFileSync("git", args, { encoding: "utf8" });
    const changes: Change[] = git(
      "diff",
      "--name-status",
      `${base}...HEAD`,
      "--",
      dir,
    )
      .split("\n")
      .filter(Boolean)
      .map((line) => {
        const parts = line.split("\t");
        return { status: parts[0] ?? "", file: parts[parts.length - 1] ?? "" };
      })
      .filter((c) => c.file.endsWith(".sql"));
    const contract = process.env.ALLOW_CONTRACT === "true";
    const problems: string[] = [];

    for (const c of changedExisting(changes))
      problems.push(`${c.file}: existing migration changed (${c.status}).`);

    const journal = `${dir}/meta/_journal.json`;
    problems.push(
      ...journalProblems(
        JSON.parse(git("show", `${base}:${journal}`)),
        JSON.parse(readFileSync(journal, "utf8")),
      ),
    );

    const added = changes.filter((c) => c.status.startsWith("A"));
    const findings = added.flatMap((c) =>
      findDestructive(c.file, readFileSync(c.file, "utf8")),
    );
    for (const f of findings)
      console.log(`::warning file=${f.file},line=${f.line}::${f.statement}`);
    for (const p of problems) console.log(`::error::${p}`);

    console.log(`Checked ${added.length} new migration(s).`);
    if (problems.length && !contract)
      throw new Error(
        "Migration history problem. Add a new migration instead (docs/runbook.md).",
      );
    if (findings.length && !contract)
      throw new Error(
        "Destructive migration found. Split it into expand/contract releases, or add the `contract` label after review (docs/runbook.md).",
      );
    if (problems.length || findings.length)
      console.log("Allowed by the `contract` label.");
  },
};

const [name = "", ...args] = process.argv.slice(2);
const command = commands[name];
if (!command) {
  console.error(`Commands: ${Object.keys(commands).join(", ")}`);
  process.exit(2);
}
command(args).catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
});
