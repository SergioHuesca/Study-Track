/** Only same-site relative paths are allowed as post-sign-in destinations (no open redirects). */
export function safeNextPath(value: string | string[] | undefined): string {
  const v = Array.isArray(value) ? value[0] : value;
  if (
    !v ||
    !v.startsWith("/") ||
    v.startsWith("//") ||
    v.startsWith("/\\") ||
    v.startsWith("/sign-in")
  ) {
    return "/";
  }
  return v;
}
