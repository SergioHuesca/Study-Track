import { execFileSync } from "node:child_process";
import { Client } from "pg";

/** Recreates the test database from zero and applies every migration. */
export default async function setup() {
  const url = new URL(
    process.env.DATABASE_URL ??
      "postgres://study@localhost:5432/study_track_test",
  );
  const dbName = url.pathname.slice(1);
  if (!dbName.endsWith("_test"))
    throw new Error(`Refusing to reset non-test database "${dbName}"`);

  const admin = new URL(url);
  admin.pathname = "/postgres";
  const client = new Client({ connectionString: admin.toString() });
  await client.connect();
  await client.query(`DROP DATABASE IF EXISTS "${dbName}" WITH (FORCE)`);
  await client.query(`CREATE DATABASE "${dbName}"`);
  await client.end();

  execFileSync("pnpm", ["exec", "tsx", "scripts/migrate.ts"], {
    env: { ...process.env, DATABASE_URL: url.toString() },
    stdio: "inherit",
  });
}
