/** Neon pooled host "ep-x-pooler.region.aws.neon.tech" → direct host "ep-x.region.aws.neon.tech". */
export function directUrl(url: string): string {
  const u = new URL(url);
  u.hostname = u.hostname.replace(/^([^.]+)-pooler\./, "$1.");
  return u.toString();
}
