/**
 * Post-deploy smoke checks (S-02 AC2). Signed-out checks only, so production never gets
 * a test session. The bypass secret both passes Vercel deployment protection and unlocks
 * the health check's database query.
 */

export type Check = {
  path: string;
  status: number;
  /** Expected redirect target path, for 3xx. */
  location?: string;
  /** Text the body must contain, for 2xx. */
  contains?: string;
};

export const CHECKS: Check[] = [
  { path: "/api/health", status: 200, contains: '"db":true' },
  { path: "/sign-in", status: 200, contains: "Sign in" },
  { path: "/", status: 307, location: "/sign-in" },
];

export async function runCheck(
  base: string,
  check: Check,
  headers: Record<string, string>,
): Promise<string | null> {
  const res = await fetch(new URL(check.path, base), {
    redirect: "manual",
    headers,
  });
  if (res.status !== check.status)
    return `${check.path}: expected ${check.status}, got ${res.status}`;
  if (check.location) {
    const location = res.headers.get("location") ?? "";
    if (new URL(location, base).pathname !== check.location)
      return `${check.path}: redirected to ${location}`;
  }
  if (check.contains && !(await res.text()).includes(check.contains))
    return `${check.path}: body lacks ${check.contains}`;
  return null;
}

export async function smoke(base: string, bypass: string, attempts = 5) {
  if (!/^https:\/\//.test(base)) throw new Error(`smoke needs an https URL`);
  if (!bypass) throw new Error("smoke needs the automation bypass secret");
  const headers: Record<string, string> = {
    "x-vercel-protection-bypass": bypass,
    "x-health-check": bypass,
  };
  let failures: string[] = [];
  for (let i = 1; i <= attempts; i++) {
    failures = [];
    for (const check of CHECKS) {
      const problem = await runCheck(base, check, headers).catch(
        (e: unknown) => `${check.path}: ${e instanceof Error ? e.message : e}`,
      );
      if (problem) failures.push(problem);
    }
    if (failures.length === 0) {
      console.log(`Smoke passed on ${base}`);
      return;
    }
    // A cold Neon compute or fresh deployment can take a few seconds.
    if (i < attempts) await new Promise((r) => setTimeout(r, i * 3000));
  }
  throw new Error(`Smoke failed on ${base}:\n${failures.join("\n")}`);
}
