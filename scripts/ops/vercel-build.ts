/**
 * Vercel build entry (vercel.json buildCommand). Preview builds migrate and seed the
 * shared `preview` database first (ADR 0002); production builds never touch a database:
 * the release workflow migrates production after taking a snapshot.
 */
import { execFileSync } from "node:child_process";
import { directUrl } from "./direct-url";

const run = (cmd: string, args: string[], env: Record<string, string> = {}) =>
  execFileSync(cmd, args, {
    stdio: "inherit",
    env: { ...process.env, ...env },
  });

if (process.env.VERCEL_ENV === "preview") {
  if (!process.env.DATABASE_URL)
    throw new Error("Preview build: DATABASE_URL is not set for Preview");
  // Migrate over a direct connection, not Neon's transaction-mode pooler.
  const direct = { DATABASE_URL: directUrl(process.env.DATABASE_URL) };
  run("pnpm", ["exec", "tsx", "scripts/migrate.ts"], direct);
  run("pnpm", ["exec", "tsx", "scripts/seed.ts"], {
    ...direct,
    SEED_ALLOWED: "1",
  });
}
run("pnpm", ["exec", "next", "build"]);
