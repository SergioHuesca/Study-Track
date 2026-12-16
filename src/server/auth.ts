import "server-only";
import { betterAuth } from "better-auth";
import { drizzleAdapter } from "better-auth/adapters/drizzle";
import { nextCookies } from "better-auth/next-js";
import { oAuthProxy } from "better-auth/plugins/oauth-proxy";
import { env } from "@/env";
import { isAllowedGithubId, parseAllowedGithubIds } from "./auth-policy";
import { getDb } from "./db/client";
import * as schema from "./db/schema";

/** Refuses to create any user whose GitHub id is not allow-listed (S-03 AC3). */
export async function allowListedUserGate(
  user: Record<string, unknown>,
): Promise<boolean> {
  const allowed = parseAllowedGithubIds(env().ALLOWED_GITHUB_IDS);
  if (isAllowedGithubId(user.githubId, allowed)) return true;
  console.warn(
    JSON.stringify({
      level: "warn",
      event: "auth.signup_refused",
      githubId: typeof user.githubId === "string" ? user.githubId : null,
    }),
  );
  return false;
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
        mapProfileToUser: (profile) => ({ githubId: String(profile.id) }),
      },
    },
    user: {
      additionalFields: {
        githubId: { type: "string", required: false },
      },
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
    databaseHooks: {
      user: {
        create: {
          before: async (user) =>
            (await allowListedUserGate(user)) ? undefined : false,
        },
      },
    },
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
