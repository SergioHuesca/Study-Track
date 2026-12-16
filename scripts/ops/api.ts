/**
 * Minimal Vercel and Neon REST clients for the ops scripts (S-02).
 * API shapes checked against @vercel/sdk 1.28 and @neondatabase/api-client 2.7.
 * Secrets are read from the environment and never logged.
 */

export function requireEnv(name: string): string {
  const value = process.env[name];
  if (!value) throw new Error(`${name} is not set`);
  return value;
}

/** Tells GitHub Actions to redact a value from all later log output. */
export function mask(value: string) {
  if (process.env.GITHUB_ACTIONS) console.log(`::add-mask::${value}`);
}

/** Exports a variable (masked unless `secret: false`) to later steps of the same job. */
export async function exportToJob(
  name: string,
  value: string,
  { secret = true }: { secret?: boolean } = {},
) {
  if (secret && value) mask(value);
  const file = process.env.GITHUB_ENV;
  if (!file)
    throw new Error("GITHUB_ENV is not set (run inside GitHub Actions)");
  if (/[\r\n]/.test(value)) throw new Error(`${name} contains a newline`);
  const { appendFile } = await import("node:fs/promises");
  await appendFile(file, `${name}=${value}\n`);
}

async function request<T>(
  base: string,
  token: string,
  path: string,
  init: RequestInit = {},
  attempt = 1,
): Promise<T> {
  const res = await fetch(`${base}${path}`, {
    ...init,
    headers: {
      authorization: `Bearer ${token}`,
      "content-type": "application/json",
      accept: "application/json",
      ...init.headers,
    },
  });
  // Neon answers 423 while another operation on the project is running.
  if ((res.status === 423 || res.status === 429) && attempt < 8) {
    await new Promise((r) => setTimeout(r, attempt * 2000));
    return request(base, token, path, init, attempt + 1);
  }
  if (!res.ok) {
    const body = (await res.text()).slice(0, 300);
    throw new Error(
      `${init.method ?? "GET"} ${base}${path.split("?")[0]} → ${res.status}: ${body}`,
    );
  }
  return (await res.json()) as T;
}

export function vercel<T>(path: string, init?: RequestInit): Promise<T> {
  const team = requireEnv("VERCEL_ORG_ID");
  const sep = path.includes("?") ? "&" : "?";
  return request<T>(
    "https://api.vercel.com",
    requireEnv("VERCEL_TOKEN"),
    `${path}${sep}teamId=${encodeURIComponent(team)}`,
    init,
  );
}

export function neon<T>(path: string, init?: RequestInit): Promise<T> {
  return request<T>(
    "https://console.neon.tech/api/v2",
    requireEnv("NEON_API_KEY"),
    path,
    init,
  );
}
