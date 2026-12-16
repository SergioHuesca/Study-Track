import { requireEnv, vercel } from "./api";
import type { DesiredEnv, ExistingEnv } from "./env-plan";

const project = () => encodeURIComponent(requireEnv("VERCEL_PROJECT_ID"));

type Project = {
  name: string;
  protectionBypass?: Record<string, { scope?: string; isEnvVar?: boolean }>;
};

export function getProject(): Promise<Project> {
  return vercel<Project>(`/v9/projects/${project()}`);
}

export async function teamSlug(): Promise<string> {
  const team = await vercel<{ slug: string }>(
    `/v2/teams/${encodeURIComponent(requireEnv("VERCEL_ORG_ID"))}`,
  );
  return team.slug;
}

export async function listEnv(): Promise<ExistingEnv[]> {
  const { envs } = await vercel<{ envs: ExistingEnv[] }>(
    `/v10/projects/${project()}/env`,
  );
  return envs;
}

/** Creates one variable for one target (no upsert: existing values are left alone). */
export async function createEnv(e: DesiredEnv): Promise<void> {
  await vercel(`/v10/projects/${project()}/env`, {
    method: "POST",
    body: JSON.stringify({
      key: e.key,
      value: e.value,
      type: e.type,
      target: [e.target],
    }),
  });
}

/** The "Protection Bypass for Automation" secret, created if the project has none. */
export async function ensureAutomationBypass(): Promise<string> {
  const find = (p: Project) =>
    Object.entries(p.protectionBypass ?? {}).find(
      ([, v]) => v.scope === "automation-bypass",
    )?.[0];
  const existing = find(await getProject());
  if (existing) return existing;
  const updated = await vercel<Project>(
    `/v1/projects/${project()}/protection-bypass`,
    {
      method: "PATCH",
      body: JSON.stringify({
        generate: { note: "GitHub Actions smoke tests" },
      }),
    },
  );
  const created = find(updated);
  if (!created) throw new Error("Vercel did not return an automation bypass");
  return created;
}

/** The current READY production deployment, to roll back to if a release fails. */
export async function currentProductionDeployment(): Promise<string | null> {
  const params = new URLSearchParams({
    projectId: requireEnv("VERCEL_PROJECT_ID"),
    target: "production",
    state: "READY",
    limit: "1",
  });
  const { deployments } = await vercel<{ deployments: { url: string }[] }>(
    `/v7/deployments?${params}`,
  );
  return deployments[0]?.url ?? null;
}
