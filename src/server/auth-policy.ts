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

export type IdentitySource = {
  action: string;
  method: string;
  oauth?: { providerId: string; profile?: Record<string, unknown> } | undefined;
};

export const NOT_ALLOWED = {
  error: "not_allowed",
  errorDescription: "This account cannot use Study-Track.",
} as const;

/**
 * Decides whether an incoming identity may create a user, link an account or
 * sign in. Only GitHub identities whose raw profile id is allow-listed pass.
 * Returns undefined to allow, or a rejection.
 */
export function checkIdentity(
  source: IdentitySource,
  allowed: ReadonlySet<string>,
): typeof NOT_ALLOWED | undefined {
  const isGithub =
    source.method === "oauth" && source.oauth?.providerId === "github";
  if (isGithub && isAllowedGithubId(source.oauth?.profile?.id, allowed))
    return undefined;
  return NOT_ALLOWED;
}

/**
 * oAuthProxy completion endpoints. They turn an encrypted profile into a session and are
 * only ever reached on the deployment that started sign-in (a preview), so production
 * refuses them: a preview holds the shared proxy secret and could otherwise mint a
 * production session (ADR 0002, S-02 security review).
 */
export function isOAuthProxyCompletion(pathname: string): boolean {
  let path = pathname;
  try {
    path = decodeURIComponent(pathname);
  } catch {
    // Malformed escapes: match on the raw path.
  }
  // Broad on purpose: production serves no auth path that mentions oauth-proxy.
  return path.toLowerCase().includes("oauth-proxy");
}
