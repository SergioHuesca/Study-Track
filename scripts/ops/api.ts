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
  if (process.env.GITHUB_ACTIONS && value) console.log(`::add-mask::${value}`);
}

/** Masks a connection string and its password, raw and URL-decoded. */
export function maskUrl(value: string) {
  mask(value);
  try {
    const { password } = new URL(value);
    mask(password);
    mask(decodeURIComponent(password));
  } catch {
    // Not a URL: the whole value is already masked.
  }
}

/** Exports a variable (masked unless `secret: false`) to later steps of the same job. */
export async function exportToJob(
  name: string,
  value: string,
  { secret = true }: { secret?: boolean } = {},
) {
  if (secret) maskUrl(value);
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
    // Bodies can echo request values (secrets), so only a short error code is logged.
    const code = await res
      .json()
      .then((b: { code?: unknown; error?: { code?: unknown } }) =>
        String(b?.error?.code ?? b?.code ?? ""),
      )
      .catch(() => "");
    const safe = /^[A-Za-z_.-]{1,60}$/.test(code) ? ` (${code})` : "";
    throw new Error(
      `${init.method ?? "GET"} ${base}${path.split("?")[0]} → ${res.status}${safe}`,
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
