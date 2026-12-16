/**
 * Plan calendar math on local calendar dates ("YYYY-MM-DD"), never on instants,
 * so time zones and DST can't shift a day (docs/03 §3). Pure: the clock is injected.
 */

export type LocalDate = string; // YYYY-MM-DD

export const PLAN_WEEKS = 24;

const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;

function toUtcMidnight(date: LocalDate): number {
  if (!ISO_DATE.test(date)) throw new Error(`Invalid local date "${date}"`);
  const ms = Date.parse(`${date}T00:00:00Z`);
  if (Number.isNaN(ms) || new Date(ms).toISOString().slice(0, 10) !== date) {
    throw new Error(`Invalid local date "${date}"`);
  }
  return ms;
}

export function isValidLocalDate(date: string): boolean {
  try {
    toUtcMidnight(date);
    return true;
  } catch {
    return false;
  }
}

/** The calendar date of `instant` in `timeZone` (IANA). */
export function toLocalDate(instant: Date, timeZone: string): LocalDate {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(instant);
  const get = (type: string) => parts.find((p) => p.type === type)?.value ?? "";
  return `${get("year")}-${get("month")}-${get("day")}`;
}

/** Whole days from `from` to `to` (negative when `to` is earlier). */
export function daysBetween(from: LocalDate, to: LocalDate): number {
  return Math.round((toUtcMidnight(to) - toUtcMidnight(from)) / 86_400_000);
}

export function addDays(date: LocalDate, days: number): LocalDate {
  return new Date(toUtcMidnight(date) + days * 86_400_000)
    .toISOString()
    .slice(0, 10);
}

/** 1 = Monday … 7 = Sunday. */
export function isoWeekday(date: LocalDate): number {
  const day = new Date(toUtcMidnight(date)).getUTCDay();
  return day === 0 ? 7 : day;
}

export type PlanPosition =
  | { status: "before"; daysUntilStart: number }
  | {
      status: "active";
      week: number;
      dayOfWeek: number;
      weekStart: LocalDate;
      weekEnd: LocalDate;
    }
  | { status: "after"; daysSinceEnd: number };

/** Where `today` falls in the 24-week plan that starts on `planStart` (a Monday). */
export function planPosition(
  today: LocalDate,
  planStart: LocalDate,
): PlanPosition {
  const offset = daysBetween(planStart, today);
  if (offset < 0) return { status: "before", daysUntilStart: -offset };
  const weekIndex = Math.floor(offset / 7);
  if (weekIndex >= PLAN_WEEKS) {
    return { status: "after", daysSinceEnd: offset - PLAN_WEEKS * 7 + 1 };
  }
  const weekStart = addDays(planStart, weekIndex * 7);
  return {
    status: "active",
    week: weekIndex + 1,
    dayOfWeek: (offset % 7) + 1,
    weekStart,
    weekEnd: addDays(weekStart, 6),
  };
}

/** Days left until the exam; 0 on exam day, negative after it. */
export function daysUntil(today: LocalDate, target: LocalDate): number {
  return daysBetween(today, target);
}
