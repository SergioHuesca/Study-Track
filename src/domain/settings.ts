import { z } from "zod";
import { daysBetween, isoWeekday, isValidLocalDate } from "./plan-calendar";

export const DEFAULT_SETTINGS = {
  planStart: "2027-01-04",
  examDate: "2027-06-18",
  weeklyGoalMinutes: 360,
  timeZone: "Asia/Tokyo",
} as const;

export function isValidTimeZone(tz: string): boolean {
  if (!tz) return false;
  try {
    new Intl.DateTimeFormat("en-US", { timeZone: tz });
    return Intl.supportedValuesOf("timeZone").includes(tz) || tz === "UTC";
  } catch {
    return false;
  }
}

const localDate = z.string().refine(isValidLocalDate, "Enter a valid date");

export const settingsInputSchema = z
  .object({
    timeZone: z.string().refine(isValidTimeZone, "Choose a valid time zone"),
    planStart: localDate.refine(
      (d) => !isValidLocalDate(d) || isoWeekday(d) === 1,
      "The plan must start on a Monday",
    ),
    examDate: localDate,
    weeklyGoalMinutes: z.coerce
      .number({ message: "Enter the weekly goal in minutes" })
      .int("Use whole minutes")
      .min(30, "The weekly goal must be at least 30 minutes")
      .max(3000, "The weekly goal can be at most 3000 minutes"),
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
