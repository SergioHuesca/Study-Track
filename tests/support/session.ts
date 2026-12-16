/**
 * Test-runner helpers that create a user, a GitHub account and a session row
 * directly in the database and sign the session cookie with the test secret.
 * Used by integration and e2e tests; no test-only code ships in the app (ADR 0002).
 */
import { randomBytes, randomUUID } from "node:crypto";
import { makeSignature } from "better-auth/crypto";
import { Client } from "pg";

export const SESSION_COOKIE = "better-auth.session_token";

/** Better Auth prefixes cookies with __Secure- when the app runs on HTTPS (previews, production). */
export function sessionCookieName(baseUrl: string): string {
  return baseUrl.startsWith("https://")
    ? `__Secure-${SESSION_COOKIE}`
    : SESSION_COOKIE;
}

export type SeededSession = {
  userId: string;
  token: string;
  cookieValue: string;
};

export async function createUserWithSession(opts: {
  databaseUrl: string;
  secret: string;
  githubId: string;
  name?: string;
  expiresAt?: Date;
}): Promise<SeededSession> {
  const client = new Client({ connectionString: opts.databaseUrl });
  await client.connect();
  try {
    const token = randomBytes(24).toString("base64url");
    // Reuse the user linked to this GitHub id if there is one (one user per provider identity).
    const existing = await client.query<{ user_id: string }>(
      `SELECT user_id FROM account WHERE provider_id = 'github' AND account_id = $1`,
      [opts.githubId],
    );
    let userId = existing.rows[0]?.user_id;
    if (!userId) {
      userId = randomUUID();
      await client.query(
        `INSERT INTO "user" (id, name, email, email_verified) VALUES ($1, $2, $3, true)`,
        [userId, opts.name ?? "Test User", `${userId}@example.test`],
      );
      await client.query(
        `INSERT INTO account (id, account_id, provider_id, user_id) VALUES ($1, $2, 'github', $3)`,
        [randomUUID(), opts.githubId, userId],
      );
    }
    await client.query(
      `INSERT INTO session (id, token, user_id, expires_at) VALUES ($1, $2, $3, $4)`,
      [
        randomUUID(),
        token,
        userId,
        opts.expiresAt ?? new Date(Date.now() + 24 * 60 * 60 * 1000),
      ],
    );
    const signature = await makeSignature(token, opts.secret);
    return {
      userId,
      token,
      cookieValue: encodeURIComponent(`${token}.${signature}`),
    };
  } finally {
    await client.end();
  }
}

export function cookieHeaders(
  cookieValue: string,
  cookieName: string = SESSION_COOKIE,
): Headers {
  return new Headers({ cookie: `${cookieName}=${cookieValue}` });
}
