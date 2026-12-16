/**
 * Ops commands run by the bootstrap, release and staging workflows (S-02).
 * Usage: tsx scripts/ops/cli.ts <command> [args]
 */
import { randomBytes } from "node:crypto";
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { exportToJob, mask, requireEnv } from "./api";
import { missingEnvVars, planEnvVars } from "./env-plan";
import { findDestructive } from "./migration-check";
import {
  connectionUri,
  createSnapshot,
  defaultBranch,
  ensurePreviewBranch,
  pruneSnapshots,
} from "./neon";
import { smoke } from "./smoke";
import {
  createEnv,
  currentProductionDeployment,
  ensureAutomationBypass,
  getProject,
  listEnv,
  teamSlug,
} from "./vercel";

const secret = () => {
  const value = randomBytes(32).toString("base64url");
  mask(value);
  return value;
};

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
    mask(databaseUrl.production);
    mask(databaseUrl.preview);
    const githubClientSecret = requireEnv("OAUTH_GITHUB_CLIENT_SECRET");
    mask(githubClientSecret);

    const plan = planEnvVars({
      productionUrl: requireEnv("PRODUCTION_URL").replace(/\/$/, ""),
      teamSlug: await teamSlug(),
      projectName: (await getProject()).name,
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

  /** Exports a direct DATABASE_URL for migrations to later steps of the job. */
  async "export-db-url"([target = ""]) {
    const branch = await branchFor(target);
    await exportToJob(
      "DATABASE_URL",
      await connectionUri(branch.id, { pooled: false }),
    );
    console.log(`DATABASE_URL exported for the ${target} branch.`);
  },

  /** Exports the Vercel automation bypass secret (created on first use). */
  async "export-bypass"() {
    await exportToJob(
      "VERCEL_AUTOMATION_BYPASS_SECRET",
      await ensureAutomationBypass(),
    );
    console.log("Automation bypass secret exported.");
  },

  /** Records the live production deployment so a failed release can roll back to it. */
  async "export-production-deployment"() {
    const url = await currentProductionDeployment();
    await exportToJob("PREVIOUS_DEPLOYMENT", url ?? "", { secret: false });
    console.log(
      url ? `Live production: ${url}` : "No production deployment yet.",
    );
  },

  /** Snapshots production before a release migration; keeps the newest 3. */
  async snapshot([label = ""]) {
    if (!/^[a-z0-9-]{1,40}$/.test(label))
      throw new Error("snapshot label must match [a-z0-9-]{1,40}");
    const branch = await createSnapshot(label);
    console.log(`Snapshot branch ${branch.name} created.`);
    const removed = await pruneSnapshots(3);
    if (removed.length) console.log(`Pruned ${removed.join(", ")}.`);
  },

  async smoke([url = ""]) {
    await smoke(url, process.env.VERCEL_AUTOMATION_BYPASS_SECRET);
  },

  /** Fails when a changed migration is destructive and the PR has no `contract` label. */
  async "check-migrations"([base = "origin/main"]) {
    const files = execFileSync(
      "git",
      ["diff", "--name-only", "--diff-filter=AM", `${base}...HEAD`],
      { encoding: "utf8" },
    )
      .split("\n")
      .filter((f) => /^src\/server\/db\/migrations\/.+\.sql$/.test(f));
    const findings = files.flatMap((f) =>
      findDestructive(f, readFileSync(f, "utf8")),
    );
    for (const f of findings)
      console.log(`::warning file=${f.file},line=${f.line}::${f.statement}`);
    if (findings.length === 0) {
      console.log(
        `Checked ${files.length} changed migration(s): additive only.`,
      );
      return;
    }
    if (process.env.ALLOW_CONTRACT === "true") {
      console.log("Destructive migration allowed by the `contract` label.");
      return;
    }
    throw new Error(
      "Destructive migration found. Split it into expand/contract releases, or add the `contract` label after review (docs/runbook.md).",
    );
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
