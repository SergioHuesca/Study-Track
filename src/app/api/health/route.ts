import { sql } from "drizzle-orm";
import { env } from "@/env";
import { getDb } from "@/server/db/client";

/**
 * Release smoke check (S-02): proves the server env is valid and the database answers.
 * Public, and says nothing beyond ok / not ok.
 */
export async function GET() {
  const headers = { "cache-control": "no-store" };
  try {
    env();
    await getDb().execute(sql`select 1`);
    return Response.json({ ok: true }, { headers });
  } catch (error) {
    console.error(
      JSON.stringify({
        event: "health.failed",
        message: error instanceof Error ? error.message : String(error),
      }),
    );
    return Response.json({ ok: false }, { status: 503, headers });
  }
}
