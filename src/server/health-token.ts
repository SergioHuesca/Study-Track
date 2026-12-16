import { createHash, timingSafeEqual } from "node:crypto";

/**
 * Whether a health request may run the database check (S-02). Only callers that hold
 * the Vercel automation bypass secret (the release and staging workflows) can make the
 * endpoint touch Neon, so anonymous traffic can't drain the free compute quota.
 */
export function isDeepHealthCheck(
  header: string | null,
  secret: string | undefined,
): boolean {
  if (!header || !secret) return false;
  // Hash both sides so the comparison is constant-time whatever the lengths.
  const a = createHash("sha256").update(header).digest();
  const b = createHash("sha256").update(secret).digest();
  return timingSafeEqual(a, b);
}
