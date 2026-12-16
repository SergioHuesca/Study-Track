/**
 * Single-user access policy (docs/03 §4): only GitHub accounts whose immutable
 * numeric id is in ALLOWED_GITHUB_IDS may sign in.
 */
export function parseAllowedGithubIds(raw: string): ReadonlySet<string> {
  const ids = raw
    .split(",")
    .map((s) => s.trim())
    .filter((s) => s.length > 0);
  for (const id of ids) {
    if (!/^\d+$/.test(id)) {
      throw new Error(
        `ALLOWED_GITHUB_IDS must contain numeric GitHub ids only, got "${id}"`,
      );
    }
  }
  return new Set(ids);
}

export function isAllowedGithubId(
  githubId: unknown,
  allowed: ReadonlySet<string>,
): boolean {
  if (typeof githubId !== "string" && typeof githubId !== "number")
    return false;
  return allowed.has(String(githubId));
}
