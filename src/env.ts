import "server-only";
import { z } from "zod";

const serverEnvSchema = z.object({
  DATABASE_URL: z.string().url(),
  BETTER_AUTH_SECRET: z
    .string()
    .min(32, "BETTER_AUTH_SECRET must be at least 32 characters"),
  BETTER_AUTH_URL: z.string().url(),
  GITHUB_CLIENT_ID: z.string().min(1),
  GITHUB_CLIENT_SECRET: z.string().min(1),
  ALLOWED_GITHUB_IDS: z
    .string()
    .min(1, "ALLOWED_GITHUB_IDS must list at least one numeric GitHub id"),
  /** Shared by production and previews for the oAuthProxy plugin (ADR 0002). */
  OAUTH_PROXY_SECRET: z.string().min(32).optional(),
  /**
   * Extra trusted origins for auth redirects (preview URLs), comma-separated.
   * Wildcards must stay scoped to this project, e.g. https://study-track-*-myteam.vercel.app;
   * a bare *.vercel.app would trust every Vercel app.
   */
  AUTH_TRUSTED_ORIGINS: z
    .string()
    .optional()
    .refine(
      (v) =>
        !v ||
        v.split(",").every((o) => {
          const host = o.trim().replace(/^https?:\/\//, "");
          return !/^\*/.test(host) && !host.includes("*.");
        }),
      "AUTH_TRUSTED_ORIGINS wildcards must be scoped to the project (no leading *. or *.domain)",
    ),
});

export type ServerEnv = z.infer<typeof serverEnvSchema>;

let cached: ServerEnv | undefined;

/**
 * Validated server environment. Parsed on first use (not at import) so that
 * `next build` works without secrets; any request fails fast if one is missing.
 */
export function env(): ServerEnv {
  if (!cached) {
    const parsed = serverEnvSchema.safeParse(process.env);
    if (!parsed.success) {
      const problems = parsed.error.issues
        .map((i) => `${i.path.join(".")}: ${i.message}`)
        .join("; ");
      throw new Error(`Invalid server environment: ${problems}`);
    }
    cached = parsed.data;
  }
  return cached;
}
