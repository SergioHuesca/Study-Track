export type TimeZoneGroup = { region: string; zones: string[] };

let cached: { list: readonly string[]; set: ReadonlySet<string> } | null = null;

/** Every IANA zone the runtime knows, plus UTC. Computed once per process. */
export function supportedTimeZones(): {
  list: readonly string[];
  set: ReadonlySet<string>;
} {
  if (!cached) {
    const list = [...new Set([...Intl.supportedValuesOf("timeZone"), "UTC"])];
    cached = { list, set: new Set(list) };
  }
  return cached;
}

/** Zones grouped by their region prefix ("Asia/Tokyo" → "Asia"), for <optgroup>s. */
export function groupTimeZones(zones: readonly string[]): TimeZoneGroup[] {
  const groups = new Map<string, string[]>();
  for (const zone of zones) {
    const slash = zone.indexOf("/");
    const region = slash === -1 ? "Other" : zone.slice(0, slash);
    const list = groups.get(region) ?? [];
    list.push(zone);
    groups.set(region, list);
  }
  return [...groups.entries()]
    .sort(([a], [b]) =>
      a === "Other" ? 1 : b === "Other" ? -1 : a.localeCompare(b),
    )
    .map(([region, list]) => ({ region, zones: list.sort() }));
}

/** "America/Argentina/Buenos_Aires" → "Argentina / Buenos Aires" (region shown by the group). */
export function timeZoneLabel(zone: string): string {
  const slash = zone.indexOf("/");
  const rest = slash === -1 ? zone : zone.slice(slash + 1);
  return rest.replaceAll("_", " ").replaceAll("/", " / ");
}
