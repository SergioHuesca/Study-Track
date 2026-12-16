import { execFileSync } from "node:child_process";
import { Client } from "pg";
import { E2E_ENV } from "../../playwright.config";

/** Recreates the e2e database and applies migrations before the server starts. */
export default async function globalSetup() {
  const url = new URL(E2E_ENV.DATABASE_URL);
  const dbName = url.pathname.slice(1);
  if (!dbName.endsWith("_e2e"))
    throw new Error(`Refusing to reset non-e2e database "${dbName}"`);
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
