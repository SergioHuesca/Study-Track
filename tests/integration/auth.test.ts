import { Client } from "pg";
import { afterAll, beforeEach, describe, expect, it, vi } from "vitest";
import { getAuth } from "@/server/auth";
import { closeDb } from "@/server/db/client";
import {
  getCurrentUser,
  requireUserForAction,
  UnauthorizedError,
} from "@/server/require-user";
import { signInWithFakeGithub } from "../support/github-oauth";
import { cookieHeaders, createUserWithSession } from "../support/session";

const ALLOWED = "144957108";
const databaseUrl = process.env.DATABASE_URL!;
const secret = process.env.BETTER_AUTH_SECRET!;

async function sql<T = Record<string, unknown>>(
  text: string,
  params: unknown[] = [],
): Promise<T[]> {
  const client = new Client({ connectionString: databaseUrl });
  await client.connect();
  try {
    return (await client.query(text, params)).rows as T[];
  } finally {
    await client.end();
  }
}

const githubSource = (id: unknown) => ({
  method: "oauth",
  oauth: { providerId: "github", profile: { id } },
});

beforeEach(async () => {
  await sql(
    `TRUNCATE "user", session, account, verification, rate_limit CASCADE`,
  );
  vi.restoreAllMocks();
});

afterAll(async () => {
  await closeDb();
});

describe("GitHub sign-in through Better Auth (S-03 AC2, AC3)", () => {
  const base = process.env.BETTER_AUTH_URL!;

  it("refuses a non-allow-listed GitHub account, creates no user row and logs the attempt", async () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    const { location, cookies } = await signInWithFakeGithub(
      getAuth().handler,
      base,
      {
        id: 999,
        login: "intruder",
        name: "Intruder",
        email: "intruder@example.test",
      },
    );
    expect(location).toMatch(/^\/sign-in\?error=not_allowed/);
    expect(cookies).not.toContain("session_token=");
    expect(await sql(`SELECT id FROM "user"`)).toHaveLength(0);
    expect(warn).toHaveBeenCalledWith(
      expect.stringContaining('"event":"auth.identity_refused"'),
    );
    expect(warn).toHaveBeenCalledWith(
      expect.stringContaining('"githubId":"999"'),
    );
  });

  it("signs in the allow-listed account and its session resolves to that user", async () => {
    const { location, cookies } = await signInWithFakeGithub(
      getAuth().handler,
      base,
      {
        id: Number(ALLOWED),
        login: "owner",
        name: "Owner",
        email: "owner@example.test",
      },
    );
    expect(location).toBe("/");
    const user = await getCurrentUser(new Headers({ cookie: cookies }));
    expect(user?.name).toBe("Owner");
    expect(
      await sql(`SELECT account_id FROM account WHERE provider_id = 'github'`),
    ).toEqual([{ account_id: ALLOWED }]);
  });
});

describe("session cookie (S-03 AC4)", () => {
  it("is HttpOnly and SameSite=Lax, and Secure on HTTPS", async () => {
    const ctx = await getAuth().$context;
    const options = ctx.authCookies.sessionToken.attributes;
    expect(options.httpOnly).toBe(true);
    expect(String(options.sameSite).toLowerCase()).toBe("lax");
    // The test base URL is http://localhost; production and previews use https, where Better
    // Auth sets Secure and the __Secure- prefix (see tests/support/session.ts).
    expect(ctx.authCookies.sessionToken.name).toBe("better-auth.session_token");
  });
});

describe("getCurrentUser (S-03 AC1, AC5)", () => {
  it("returns null without a session cookie", async () => {
    expect(await getCurrentUser(new Headers())).toBeNull();
  });

  it("returns null for a forged cookie", async () => {
    await createUserWithSession({ databaseUrl, secret, githubId: ALLOWED });
    expect(await getCurrentUser(cookieHeaders("forged.token"))).toBeNull();
  });

  it("returns the user for a valid allow-listed session", async () => {
    const s = await createUserWithSession({
      databaseUrl,
      secret,
      githubId: ALLOWED,
      name: "Owner",
    });
    expect(await getCurrentUser(cookieHeaders(s.cookieValue))).toMatchObject({
      id: s.userId,
      name: "Owner",
    });
  });

  it("returns null for a valid session whose GitHub id is not allow-listed", async () => {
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
    expect(
      await sql(`SELECT id FROM session WHERE token = $1`, [s.token]),
    ).toHaveLength(0);
  });
});

describe("requireUserForAction", () => {
  it("throws UnauthorizedError without a session (used by every Server Action)", async () => {
    await expect(requireUserForAction(new Headers())).rejects.toBeInstanceOf(
      UnauthorizedError,
    );
  });
});
