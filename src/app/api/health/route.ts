import { sql } from "drizzle-orm";
import { env } from "@/env";
import { getDb } from "@/server/db/client";
import { isDeepHealthCheck } from "@/server/health-token";

/**
 * Release smoke check (S-02). Anyone gets a static `{ok:true}`; only a request with the
 * automation bypass secret in `x-health-check` also validates the server env and runs
 * `select 1`, answering `{ok:true,db:true}`. Says nothing beyond ok / not ok.
 */
export async function GET(request: Request) {
  const headers = { "cache-control": "no-store" };
  if (
    !isDeepHealthCheck(
      request.headers.get("x-health-check"),
      process.env.VERCEL_AUTOMATION_BYPASS_SECRET,
    )
  ) {
    return Response.json({ ok: true }, { headers });
  }
  try {
    env();
    await getDb().execute(sql`select 1`);
    return Response.json({ ok: true, db: true }, { headers });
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
