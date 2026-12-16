/**
 * Seeds fake data for local development, previews and e2e. Never run against production:
 * it refuses when VERCEL_ENV=production.
 *
 * Creates the owner user linked to the first id in ALLOWED_GITHUB_IDS, so signing in with
 * that GitHub account on a preview lands on the seeded data.
 */
import { Client } from "pg";

async function main() {
  if (process.env.VERCEL_ENV === "production")
    throw new Error("Refusing to seed production");
  const url = process.env.DATABASE_URL;
  const githubId = process.env.ALLOWED_GITHUB_IDS?.split(",")[0]?.trim();
  if (!url) throw new Error("DATABASE_URL is not set");
  if (!githubId) throw new Error("ALLOWED_GITHUB_IDS is not set");

  const client = new Client({ connectionString: url });
  await client.connect();
  try {
    await client.query("BEGIN");
    await client.query(
      `INSERT INTO "user" (id, name, email, email_verified, github_id)
       VALUES ('seed-owner', 'Preview Owner', 'owner@example.test', true, $1)
       ON CONFLICT (id) DO NOTHING`,
      [githubId],
    );
    await client.query(
      `INSERT INTO account (id, account_id, provider_id, user_id)
       VALUES ('seed-owner-github', $1, 'github', 'seed-owner')
       ON CONFLICT (provider_id, account_id) DO NOTHING`,
      [githubId],
    );
    await client.query("COMMIT");
    console.log("Seed data applied.");
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    await client.end();
  }
}

main().catch((error: unknown) => {
  console.error(error);
  process.exit(1);
});
