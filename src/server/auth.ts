import "server-only";
import { betterAuth } from "better-auth";
import { drizzleAdapter } from "better-auth/adapters/drizzle";
import { nextCookies } from "better-auth/next-js";
import { oAuthProxy } from "better-auth/plugins/oauth-proxy";
import { env } from "@/env";
import {
  checkIdentity,
  type IdentitySource,
  parseAllowedGithubIds,
} from "./auth-policy";
import { getDb } from "./db/client";
import * as schema from "./db/schema";

/**
 * Allow-list gate for every provider identity: user creation, account linking
 * and every GitHub sign-in (S-03 AC2, AC3). Uses the raw GitHub profile id, which
 * Better Auth passes on direct and oAuthProxy flows alike.
 */
export function allowListGate(source: IdentitySource) {
  const rejection = checkIdentity(
    source,
    parseAllowedGithubIds(env().ALLOWED_GITHUB_IDS),
  );
  if (rejection) {
    const id = source.oauth?.profile?.id;
    console.warn(
      JSON.stringify({
        level: "warn",
        event: "auth.identity_refused",
        action: source.action,
        provider: source.oauth?.providerId ?? source.method,
        githubId:
          typeof id === "string" || typeof id === "number" ? String(id) : null,
      }),
    );
  }
  return rejection;
}

function trustedOrigins(): string[] {
  const e = env();
  const origins = [e.BETTER_AUTH_URL];
  // The current Vercel deployment (preview or production) is always trusted.
  if (process.env.VERCEL_URL) origins.push(`https://${process.env.VERCEL_URL}`);
  if (process.env.VERCEL_BRANCH_URL)
    origins.push(`https://${process.env.VERCEL_BRANCH_URL}`);
  for (const o of (e.AUTH_TRUSTED_ORIGINS ?? "").split(",")) {
    if (o.trim()) origins.push(o.trim());
  }
  return origins;
}

function createAuth() {
  const e = env();
  return betterAuth({
    secret: e.BETTER_AUTH_SECRET,
    baseURL: e.BETTER_AUTH_URL,
    trustedOrigins: trustedOrigins(),
    database: drizzleAdapter(getDb(), { provider: "pg", schema }),
    emailAndPassword: { enabled: false },
    socialProviders: {
      github: {
        clientId: e.GITHUB_CLIENT_ID,
        clientSecret: e.GITHUB_CLIENT_SECRET,
      },
    },
    user: {
      validateUserInfo: ({ source }) => allowListGate(source),
    },
    account: {
      // Never attach a GitHub identity to an existing user by matching email.
      accountLinking: { enabled: false },
    },
    session: {
      expiresIn: 60 * 60 * 24 * 30, // 30 days, rolling
      updateAge: 60 * 60 * 24, // refresh expiry at most once a day
    },
    rateLimit: { enabled: true, storage: "database" },
    plugins: [
      ...(e.OAUTH_PROXY_SECRET
        ? [
            oAuthProxy({
              productionURL: e.BETTER_AUTH_URL,
              secret: e.OAUTH_PROXY_SECRET,
            }),
          ]
        : []),
      nextCookies(), // must stay last
    ],
  });
}

let auth: ReturnType<typeof createAuth> | undefined;

/** Lazily created so builds don't need secrets. */
export function getAuth() {
  auth ??= createAuth();
  return auth;
}
