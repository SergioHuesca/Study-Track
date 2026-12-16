import { neon, requireEnv } from "./api";

type Branch = {
  id: string;
  name: string;
  default?: boolean;
  created_at: string;
};

const project = () => encodeURIComponent(requireEnv("NEON_PROJECT_ID"));

export const PREVIEW_BRANCH = "preview";
export const SNAPSHOT_PREFIX = "pre-release-";

export async function listBranches(): Promise<Branch[]> {
  const { branches } = await neon<{ branches: Branch[] }>(
    `/projects/${project()}/branches`,
  );
  return branches;
}

export async function defaultBranch(): Promise<Branch> {
  const branch = (await listBranches()).find((b) => b.default);
  if (!branch) throw new Error("Neon project has no default branch");
  return branch;
}

/**
 * The shared `preview` branch (ADR 0002): a new root branch with the schema only,
 * so it never holds production rows.
 */
export async function ensurePreviewBranch(): Promise<
  Branch & { created: boolean }
> {
  const existing = (await listBranches()).find(
    (b) => b.name === PREVIEW_BRANCH,
  );
  if (existing) return { ...existing, created: false };
  const parent = await defaultBranch();
  const { branch } = await neon<{ branch: Branch }>(
    `/projects/${project()}/branches`,
    {
      method: "POST",
      body: JSON.stringify({
        branch: {
          name: PREVIEW_BRANCH,
          parent_id: parent.id,
          init_source: "schema-only",
        },
        endpoints: [{ type: "read_write" }],
      }),
    },
  );
  console.log(`Created Neon branch "${PREVIEW_BRANCH}" (schema only).`);
  return { ...branch, created: true };
}

/**
 * Connection string for the branch's owner role and first database. Pooled for the app;
 * direct (unpooled) for migrations.
 */
export async function connectionUri(
  branchId: string,
  { pooled }: { pooled: boolean },
): Promise<string> {
  const base = `/projects/${project()}/branches/${encodeURIComponent(branchId)}`;
  const { roles } = await neon<{
    roles: { name: string; protected?: boolean }[];
  }>(`${base}/roles`);
  const { databases } = await neon<{
    databases: { name: string; owner_name: string }[];
  }>(`${base}/databases`);
  const db = databases[0];
  if (!db) throw new Error(`Branch ${branchId} has no database`);
  const role = roles.find((r) => r.name === db.owner_name) ?? roles[0];
  if (!role) throw new Error(`Branch ${branchId} has no role`);
  const params = new URLSearchParams({
    branch_id: branchId,
    database_name: db.name,
    role_name: role.name,
    pooled: String(pooled),
  });
  const { uri } = await neon<{ uri: string }>(
    `/projects/${project()}/connection_uri?${params}`,
  );
  return uri;
}

/** Copy-on-write snapshot of production taken before a release migrates it. */
export async function createSnapshot(label: string): Promise<Branch> {
  const parent = await defaultBranch();
  const { branch } = await neon<{ branch: Branch }>(
    `/projects/${project()}/branches`,
    {
      method: "POST",
      body: JSON.stringify({
        branch: { name: `${SNAPSHOT_PREFIX}${label}`, parent_id: parent.id },
      }),
    },
  );
  return branch;
}

/**
 * The preview branch, refusing anything that could be production. Used before
 * destructive preview maintenance.
 */
export async function previewBranchOnly(): Promise<Branch> {
  const branches = await listBranches();
  const preview = branches.find((b) => b.name === PREVIEW_BRANCH);
  if (!preview) throw new Error(`No "${PREVIEW_BRANCH}" branch yet`);
  const production = branches.find((b) => b.default);
  if (preview.default || preview.id === production?.id)
    throw new Error("Refusing: the preview branch is the default branch");
  return preview;
}

/** Keeps the newest `keep` snapshots; Neon Free allows only 10 branches. */
export async function pruneSnapshots(keep: number): Promise<string[]> {
  const snapshots = (await listBranches())
    .filter((b) => b.name.startsWith(SNAPSHOT_PREFIX))
    .sort((a, b) => b.created_at.localeCompare(a.created_at));
  const removed: string[] = [];
  for (const old of snapshots.slice(keep)) {
    await neon(
      `/projects/${project()}/branches/${encodeURIComponent(old.id)}`,
      { method: "DELETE" },
    );
    removed.push(old.name);
  }
  return removed;
}
