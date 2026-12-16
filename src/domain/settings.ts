import { z } from "zod";
import { daysBetween, isoWeekday, isValidLocalDate } from "./plan-calendar";

export const DEFAULT_SETTINGS = {
  planStart: "2027-01-04",
  examDate: "2027-06-18",
  weeklyGoalMinutes: 360,
  timeZone: "Asia/Tokyo",
} as const;

const MIN_DATE = "2024-01-01";
const MAX_DATE = "2035-12-31";

/**
 * The canonical IANA name for a zone Intl accepts (e.g. "Asia/Calcutta" → "Asia/Kolkata"
 * where the runtime canonicalises), or null if it is not a valid zone.
 */
export function canonicalTimeZone(tz: unknown): string | null {
  if (
    typeof tz !== "string" ||
    tz.length === 0 ||
    tz.length > 64 ||
    !/^[A-Za-z0-9_+\-/]+$/.test(tz)
  )
    return null;
  try {
    return new Intl.DateTimeFormat("en-US", { timeZone: tz }).resolvedOptions()
      .timeZone;
  } catch {
    return null;
  }
}

export function isValidTimeZone(tz: unknown): boolean {
  return canonicalTimeZone(tz) !== null;
}

const localDate = z
  .string({ message: "Enter a date" })
  .refine(isValidLocalDate, "Enter a valid date")
  .refine(
    (d) => !isValidLocalDate(d) || (d >= MIN_DATE && d <= MAX_DATE),
    "Choose a date between 2024 and 2035",
  );

export const settingsInputSchema = z
  .object({
    timeZone: z
      .string({ message: "Choose a time zone" })
      .refine(isValidTimeZone, "Choose a valid time zone")
      .transform((tz) => canonicalTimeZone(tz) ?? tz),
    planStart: localDate.refine(
      (d) => !isValidLocalDate(d) || isoWeekday(d) === 1,
      "The plan must start on a Monday",
    ),
    examDate: localDate,
    weeklyGoalMinutes: z.preprocess(
      (v) => (v === "" || v === null || v === undefined ? undefined : v),
      z.coerce
        .number({ message: "Enter the weekly goal in minutes" })
        .int("Use whole minutes")
        .min(30, "The weekly goal must be at least 30 minutes")
        .max(3000, "The weekly goal can be at most 3000 minutes"),
    ),
  })
  .refine(
    (s) =>
      !isValidLocalDate(s.planStart) ||
      !isValidLocalDate(s.examDate) ||
      daysBetween(s.planStart, s.examDate) > 0,
    {
      path: ["examDate"],
      message: "The exam date must be after the plan start",
    },
  );

export type SettingsInput = z.infer<typeof settingsInputSchema>;
