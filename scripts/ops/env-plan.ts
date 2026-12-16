/**
 * Pure planning for the Vercel environment variables that bootstrap sets (S-02).
 * Kept free of I/O so it can be unit tested.
 */

export type Target = "production" | "preview";
export type EnvType = "sensitive" | "encrypted";

export type DesiredEnv = {
  key: string;
  value: string;
  target: Target;
  type: EnvType;
};

export type ExistingEnv = { key: string; target?: string[] | string };

export type PlanInput = {
  productionUrl: string;
  /** Vercel team slug, used to scope the preview-origin wildcard to this project. */
  teamSlug: string;
  projectName: string;
  stagingAlias: string;
  githubClientId: string;
  githubClientSecret: string;
  allowedGithubIds: string;
  databaseUrl: Record<Target, string>;
  /** Generated once; only used for variables that don't exist yet. */
  generated: {
    authSecret: Record<Target, string>;
    oauthProxySecret: string;
  };
};

/** Preview URLs look like https://<project>-<hash|git-branch>-<team>.vercel.app. */
export function previewOriginPattern(projectName: string, teamSlug: string) {
  return `https://${projectName}-*-${teamSlug}.vercel.app`;
}

export function planEnvVars(input: PlanInput): DesiredEnv[] {
  const trusted = [
    previewOriginPattern(input.projectName, input.teamSlug),
    `https://${input.stagingAlias}`,
  ].join(",");

  const shared = (target: Target): DesiredEnv[] => [
    {
      key: "DATABASE_URL",
      value: input.databaseUrl[target],
      target,
      type: "sensitive",
    },
    {
      key: "BETTER_AUTH_SECRET",
      value: input.generated.authSecret[target],
      target,
      type: "sensitive",
    },
    // Previews also point here: oAuthProxy sends the GitHub callback through production.
    {
      key: "BETTER_AUTH_URL",
      value: input.productionUrl,
      target,
      type: "encrypted",
    },
    {
      key: "GITHUB_CLIENT_ID",
      value: input.githubClientId,
      target,
      type: "encrypted",
    },
    {
      key: "GITHUB_CLIENT_SECRET",
      value: input.githubClientSecret,
      target,
      type: "sensitive",
    },
    {
      key: "ALLOWED_GITHUB_IDS",
      value: input.allowedGithubIds,
      target,
      type: "encrypted",
    },
    {
      key: "OAUTH_PROXY_SECRET",
      value: input.generated.oauthProxySecret,
      target,
      type: "sensitive",
    },
    {
      key: "AUTH_TRUSTED_ORIGINS",
      value: trusted,
      target,
      type: "encrypted",
    },
  ];

  return [...shared("production"), ...shared("preview")];
}

function targetsOf(env: ExistingEnv): string[] {
  if (!env.target) return [];
  return Array.isArray(env.target) ? env.target : [env.target];
}

/**
 * Variables that are not set yet for their target. Existing ones are never overwritten,
 * so re-running bootstrap doesn't rotate secrets or sign Sergio out.
 */
export function missingEnvVars(
  desired: DesiredEnv[],
  existing: ExistingEnv[],
): DesiredEnv[] {
  return desired.filter(
    (d) =>
      !existing.some((e) => e.key === d.key && targetsOf(e).includes(d.target)),
  );
}
