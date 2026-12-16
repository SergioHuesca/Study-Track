import { describe, expect, it } from "vitest";
import {
  canonicalTimeZone,
  DEFAULT_SETTINGS,
  isValidTimeZone,
  settingsInputSchema,
} from "./settings";

const valid = { ...DEFAULT_SETTINGS, weeklyGoalMinutes: "360" };

function errors(input: Record<string, unknown>) {
  const r = settingsInputSchema.safeParse(input);
  return r.success
    ? {}
    : Object.fromEntries(
        r.error.issues.map((i) => [i.path.join("."), i.message]),
      );
}

describe("settingsInputSchema (S-20, S-06 AC2)", () => {
  it("accepts the plan defaults and coerces minutes", () => {
    const r = settingsInputSchema.parse(valid);
    expect(r.weeklyGoalMinutes).toBe(360);
  });

  it("rejects an exam date on or before the plan start", () => {
    expect(errors({ ...valid, examDate: "2027-01-04" })).toEqual({
      examDate: "The exam date must be after the plan start",
    });
  });

  it("requires the plan to start on a Monday", () => {
    expect(errors({ ...valid, planStart: "2027-01-05" })).toEqual({
      planStart: "The plan must start on a Monday",
    });
  });

  it("rejects invalid dates, time zones and goals", () => {
    expect(errors({ ...valid, examDate: "2027-02-30" })).toHaveProperty(
      "examDate",
      "Enter a valid date",
    );
    expect(errors({ ...valid, timeZone: "Mars/Olympus" })).toHaveProperty(
      "timeZone",
    );
    expect(errors({ ...valid, weeklyGoalMinutes: "10" })).toHaveProperty(
      "weeklyGoalMinutes",
    );
    expect(errors({ ...valid, weeklyGoalMinutes: "12.5" })).toHaveProperty(
      "weeklyGoalMinutes",
      "Use whole minutes",
    );
    expect(errors({ ...valid, weeklyGoalMinutes: "abc" })).toHaveProperty(
      "weeklyGoalMinutes",
    );
  });
});

describe("time zones", () => {
  it("accepts IANA zones, UTC and legacy aliases; refuses junk", () => {
    expect(isValidTimeZone("Asia/Tokyo")).toBe(true);
    expect(isValidTimeZone("UTC")).toBe(true);
    expect(isValidTimeZone("Asia/Calcutta")).toBe(true);
    expect(isValidTimeZone("")).toBe(false);
    expect(isValidTimeZone("Not/AZone")).toBe(false);
    expect(isValidTimeZone("x".repeat(65))).toBe(false);
    expect(isValidTimeZone("Asia/Tokyo; DROP")).toBe(false);
    expect(isValidTimeZone(42)).toBe(false);
  });

  it("stores the canonical name", () => {
    expect(canonicalTimeZone("Asia/Tokyo")).toBe("Asia/Tokyo");
    expect(
      settingsInputSchema.parse({ ...valid, timeZone: "Asia/Tokyo" }).timeZone,
    ).toBe("Asia/Tokyo");
  });
});
