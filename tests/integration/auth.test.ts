import { Client } from "pg";
import { afterAll, describe, expect, it } from "vitest";
import { allowListedUserGate, getAuth } from "@/server/auth";
import {
  getCurrentUser,
  requireUserForAction,
  UnauthorizedError,
} from "@/server/require-user";
import { cookieHeaders, createUserWithSession } from "../support/session";

const ALLOWED = "144957108";
const databaseUrl = process.env.DATABASE_URL!;
const secret = process.env.BETTER_AUTH_SECRET!;

async function countUsersWithGithubId(githubId: string): Promise<number> {
  const client = new Client({ connectionString: databaseUrl });
  await client.connect();
  const { rows } = await client.query(
    `SELECT count(*)::int AS n FROM "user" WHERE github_id = $1`,
    [githubId],
  );
  await client.end();
  return rows[0].n;
}

afterAll(async () => {
  // Release the app's pool so the runner can exit.
  const { closeDb } = await import("@/server/db/client");
  await closeDb();
});

describe("sign-up gate (S-03 AC2, AC3)", () => {
  it("allows the allow-listed GitHub id", async () => {
    expect(await allowListedUserGate({ githubId: ALLOWED })).toBe(true);
  });

  it("refuses other ids and a missing id", async () => {
    expect(await allowListedUserGate({ githubId: "1" })).toBe(false);
    expect(await allowListedUserGate({})).toBe(false);
  });

  it("creates no user row when Better Auth provisions a non-allow-listed GitHub user", async () => {
    const ctx = await getAuth().$context;
    await expect(
      ctx.internalAdapter.createOAuthUser(
        {
          name: "Intruder",
          email: "intruder@example.test",
          emailVerified: true,
          githubId: "999",
        } as never,
        { providerId: "github", accountId: "999" },
      ),
    ).rejects.toThrow();
    expect(await countUsersWithGithubId("999")).toBe(0);
  });

  it("creates the user and account for the allow-listed id", async () => {
    const ctx = await getAuth().$context;
    const created = await ctx.internalAdapter.createOAuthUser(
      {
        name: "Sergio",
        email: "owner@example.test",
        emailVerified: true,
        githubId: ALLOWED,
      } as never,
      { providerId: "github", accountId: ALLOWED },
    );
    expect(created.user.id).toBeTruthy();
    expect(await countUsersWithGithubId(ALLOWED)).toBe(1);
  });
});

describe("getCurrentUser (S-03 AC1, AC5)", () => {
  it("returns null without a session cookie", async () => {
    expect(await getCurrentUser(new Headers())).toBeNull();
  });

  it("returns null for a forged cookie", async () => {
    expect(await getCurrentUser(cookieHeaders("forged.token"))).toBeNull();
  });

  it("returns the user for a valid allow-listed session", async () => {
    const s = await createUserWithSession({
      databaseUrl,
      secret,
      githubId: ALLOWED,
      name: "Owner",
    });
    const user = await getCurrentUser(cookieHeaders(s.cookieValue));
    expect(user?.id).toBe(s.userId);
  });

  it("returns null for a valid session whose GitHub id is no longer allow-listed", async () => {
    const s = await createUserWithSession({
      databaseUrl,
      secret,
      githubId: "424242",
    });
    expect(await getCurrentUser(cookieHeaders(s.cookieValue))).toBeNull();
  });

  it("returns null for an expired session", async () => {
    const s = await createUserWithSession({
      databaseUrl,
      secret,
      githubId: ALLOWED,
      expiresAt: new Date(Date.now() - 1000),
    });
    expect(await getCurrentUser(cookieHeaders(s.cookieValue))).toBeNull();
  });

  it("revokes the session server-side on sign-out (AC4)", async () => {
    const s = await createUserWithSession({
      databaseUrl,
      secret,
      githubId: ALLOWED,
    });
    await getAuth().api.signOut({ headers: cookieHeaders(s.cookieValue) });
    expect(await getCurrentUser(cookieHeaders(s.cookieValue))).toBeNull();
  });
});

describe("requireUserForAction", () => {
  it("throws UnauthorizedError without a session (used by every Server Action)", async () => {
    await expect(requireUserForAction(new Headers())).rejects.toBeInstanceOf(
      UnauthorizedError,
    );
  });
});
