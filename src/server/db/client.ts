import "server-only";
import { drizzle, type NodePgDatabase } from "drizzle-orm/node-postgres";
import { Pool } from "pg";
import { env } from "@/env";
import * as schema from "./schema";

export type Db = NodePgDatabase<typeof schema>;

let db: Db | undefined;
let pool: Pool | undefined;

/** Lazily created so builds don't need DATABASE_URL. One small pool per instance. */
export function getDb(): Db {
  if (!db) {
    pool = new Pool({
      connectionString: env().DATABASE_URL,
      max: 5,
      idleTimeoutMillis: 10_000,
    });
    // Without a listener, an idle client dropped by the server would crash the process.
    pool.on("error", (error) => {
      console.error(
        JSON.stringify({
          level: "error",
          event: "db.pool_error",
          message: error.message,
        }),
      );
    });
    db = drizzle(pool, { schema });
  }
  return db;
}

/** Closes the pool (tests and scripts only). */
export async function closeDb(): Promise<void> {
  await pool?.end();
  pool = undefined;
  db = undefined;
}
