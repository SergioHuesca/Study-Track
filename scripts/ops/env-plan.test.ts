import { describe, expect, it } from "vitest";
import {
  missingEnvVars,
  planEnvVars,
  previewOriginPattern,
  type PlanInput,
} from "./env-plan";

const input: PlanInput = {
  productionUrl: "https://app.example.app",
  teamSlug: "team-1",
  projectName: "study-track",
  stagingAlias: "study-track-staging.vercel.app",
  githubClientId: "cid",
  githubClientSecret: "csecret",
  allowedGithubIds: "1",
  databaseUrl: { production: "postgres://prod", preview: "postgres://prev" },
  generated: {
    authSecret: { production: "p".repeat(43), preview: "q".repeat(43) },
    oauthProxySecret: "o".repeat(43),
  },
};

describe("planEnvVars", () => {
  const plan = planEnvVars(input);
  const get = (key: string, target: string) =>
    plan.find((e) => e.key === key && e.target === target);

  it("sets every variable the app's env schema needs, per target", () => {
    for (const target of ["production", "preview"])
      for (const key of [
        "DATABASE_URL",
        "BETTER_AUTH_SECRET",
        "BETTER_AUTH_URL",
        "GITHUB_CLIENT_ID",
        "GITHUB_CLIENT_SECRET",
        "ALLOWED_GITHUB_IDS",
        "OAUTH_PROXY_SECRET",
        "AUTH_TRUSTED_ORIGINS",
      ])
        expect(get(key, target), `${key} ${target}`).toBeDefined();
  });

  it("keeps production and preview databases and auth secrets apart", () => {
    expect(get("DATABASE_URL", "preview")?.value).toBe("postgres://prev");
    expect(get("DATABASE_URL", "production")?.value).toBe("postgres://prod");
    expect(get("BETTER_AUTH_SECRET", "preview")?.value).not.toBe(
      get("BETTER_AUTH_SECRET", "production")?.value,
    );
  });

  it("shares the oAuthProxy secret and sends previews' callback through production", () => {
    expect(get("OAUTH_PROXY_SECRET", "preview")?.value).toBe(
      get("OAUTH_PROXY_SECRET", "production")?.value,
    );
    expect(get("BETTER_AUTH_URL", "preview")?.value).toBe(input.productionUrl);
  });

  it("marks secrets as sensitive", () => {
    for (const key of [
      "DATABASE_URL",
      "BETTER_AUTH_SECRET",
      "GITHUB_CLIENT_SECRET",
      "OAUTH_PROXY_SECRET",
    ])
      expect(plan.filter((e) => e.key === key).map((e) => e.type)).toEqual([
        "sensitive",
        "sensitive",
      ]);
  });

  it("trusts only this project's preview hosts and the staging alias", () => {
    expect(previewOriginPattern("study-track", "team-1")).toBe(
      "https://study-track-*-team-1.vercel.app",
    );
    expect(get("AUTH_TRUSTED_ORIGINS", "production")?.value).toBe(
      "https://study-track-*-team-1.vercel.app,https://study-track-staging.vercel.app",
    );
  });
});

describe("missingEnvVars", () => {
  it("skips variables that already exist for the same target", () => {
    const plan = planEnvVars(input);
    const missing = missingEnvVars(plan, [
      { key: "DATABASE_URL", target: ["production", "preview"] },
      { key: "BETTER_AUTH_SECRET", target: "production" },
    ]);
    expect(missing.some((e) => e.key === "DATABASE_URL")).toBe(false);
    expect(
      missing
        .filter((e) => e.key === "BETTER_AUTH_SECRET")
        .map((e) => e.target),
    ).toEqual(["preview"]);
    expect(missing).toHaveLength(plan.length - 3);
  });
});
