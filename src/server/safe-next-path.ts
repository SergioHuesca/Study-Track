/** Only same-site relative paths are allowed as post-sign-in destinations (no open redirects). */
export function safeNextPath(value: string | string[] | undefined): string {
  const raw = Array.isArray(value) ? value[0] : value;
  // Control characters and backslashes are normalised away by browsers ("/\t/evil.com").
  if (!raw || !raw.startsWith("/") || /[\x00-\x1f\x7f\\]/.test(raw)) return "/";
  const base = "http://same-site.invalid";
  let url: URL;
  try {
    url = new URL(raw, base);
  } catch {
    return "/";
  }
  if (url.origin !== base || url.pathname.startsWith("/sign-in")) return "/";
  return url.pathname + url.search;
}
