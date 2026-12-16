/**
 * Applies pending SQL migrations from src/server/db/migrations.
 * Used locally, in CI, by preview builds and by the release workflow.
 */
import { drizzle } from "drizzle-orm/node-postgres";
import { migrate } from "drizzle-orm/node-postgres/migrator";
import { Pool } from "pg";

/** Arbitrary app-wide key for pg_advisory_lock ("study-track migrate"). */
const MIGRATION_LOCK = 7_301_202_601;

async function main() {
  const url = process.env.DATABASE_URL;
  if (!url) throw new Error("DATABASE_URL is not set");
  // One connection, so the session lock below covers the migrator's queries too.
  const pool = new Pool({ connectionString: url, max: 1 });
  const client = await pool.connect();
  try {
    // Serializes concurrent runs (a release and a preview build, or two previews).
    await client.query("select pg_advisory_lock($1)", [MIGRATION_LOCK]);
    await migrate(drizzle(client), {
      migrationsFolder: "src/server/db/migrations",
    });
    console.log("Migrations applied.");
  } finally {
    await client
      .query("select pg_advisory_unlock($1)", [MIGRATION_LOCK])
      .catch(() => undefined);
    client.release();
    await pool.end();
  }
}

main().catch((error: unknown) => {
  console.error(error);
  process.exit(1);
});
