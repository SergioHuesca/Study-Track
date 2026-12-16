import type { LocalDate } from "@/domain/plan-calendar";

/** "Mon, Jan 4, 2027" for a local date, independent of the server's time zone. */
export function formatLocalDate(
  date: LocalDate,
  opts: { year?: boolean } = {},
): string {
  return new Intl.DateTimeFormat("en-US", {
    timeZone: "UTC",
    weekday: "short",
    month: "short",
    day: "numeric",
    ...(opts.year ? { year: "numeric" } : {}),
  }).format(new Date(`${date}T00:00:00Z`));
}

export function plural(n: number, one: string, many = `${one}s`): string {
  return `${n} ${Math.abs(n) === 1 ? one : many}`;
}

/** 360 → "6 h", 100 → "1 h 40 min", 45 → "45 min". */
export function formatMinutes(total: number): string {
  const minutes = Math.max(0, Math.round(total));
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  if (h === 0) return `${m} min`;
  return m === 0 ? `${h} h` : `${h} h ${m} min`;
}
