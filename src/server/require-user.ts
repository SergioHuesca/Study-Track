import "server-only";
import { and, eq } from "drizzle-orm";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { env } from "@/env";
import { getAuth } from "./auth";
import { isAllowedGithubId, parseAllowedGithubIds } from "./auth-policy";
import { getDb } from "./db/client";
import { account } from "./db/schema";
import { safeNextPath } from "./safe-next-path";

export type CurrentUser = { id: string; name: string; image: string | null };

/**
 * Returns the signed-in, allow-listed user, or null. Re-checks the GitHub id
 * stored by the provider (account.account_id) against the allow-list on every
 * call, so removing an id from ALLOWED_GITHUB_IDS revokes access immediately.
 */
export async function getCurrentUser(
  requestHeaders?: Headers,
): Promise<CurrentUser | null> {
  const session = await getAuth().api.getSession({
    headers: requestHeaders ?? (await headers()),
  });
  if (!session) return null;

  const [githubAccount] = await getDb()
    .select({ accountId: account.accountId })
    .from(account)
    .where(
      and(
        eq(account.userId, session.user.id),
        eq(account.providerId, "github"),
      ),
    )
    .limit(1);

  const allowed = parseAllowedGithubIds(env().ALLOWED_GITHUB_IDS);
  if (!githubAccount || !isAllowedGithubId(githubAccount.accountId, allowed))
    return null;

  return {
    id: session.user.id,
    name: session.user.name,
    image: session.user.image ?? null,
  };
}

/** For pages: redirects to /sign-in when there is no allow-listed session. */
export async function requireUser(): Promise<CurrentUser> {
  const requestHeaders = await headers();
  const user = await getCurrentUser(requestHeaders);
  if (!user) {
    const next = safeNextPath(requestHeaders.get("x-pathname") ?? undefined);
    redirect(
      next === "/" ? "/sign-in" : `/sign-in?next=${encodeURIComponent(next)}`,
    );
  }
  return user;
}

export class UnauthorizedError extends Error {
  constructor() {
    super("Not signed in");
    this.name = "UnauthorizedError";
  }
}

/** For Server Actions: throws instead of redirecting, so callers can return an error result. */
export async function requireUserForAction(
  requestHeaders?: Headers,
): Promise<CurrentUser> {
  const user = await getCurrentUser(requestHeaders);
  if (!user) throw new UnauthorizedError();
  return user;
}
