import { describe, expect, it } from "vitest";
import {
  addDays,
  daysBetween,
  daysUntil,
  isoWeekday,
  isValidLocalDate,
  planPosition,
  toLocalDate,
} from "./plan-calendar";

const START = "2027-01-04"; // Monday, Week 1

describe("toLocalDate", () => {
  it("uses the user's time zone, not UTC", () => {
    // 2027-01-03 16:30 UTC is already Monday Jan 4 in Tokyo, still Sunday in Mexico City.
    const instant = new Date("2027-01-03T16:30:00Z");
    expect(toLocalDate(instant, "Asia/Tokyo")).toBe("2027-01-04");
    expect(toLocalDate(instant, "America/Mexico_City")).toBe("2027-01-03");
  });

  it("is stable across a DST change", () => {
    // Europe/Madrid springs forward on 2027-03-28 at 02:00 local.
    expect(toLocalDate(new Date("2027-03-28T00:30:00Z"), "Europe/Madrid")).toBe(
      "2027-03-28",
    );
    expect(toLocalDate(new Date("2027-03-27T22:59:00Z"), "Europe/Madrid")).toBe(
      "2027-03-27",
    );
    expect(toLocalDate(new Date("2027-03-27T23:00:00Z"), "Europe/Madrid")).toBe(
      "2027-03-28",
    );
  });
});

describe("date arithmetic", () => {
  it("counts whole days, including across month and year ends and DST weeks", () => {
    expect(daysBetween("2026-12-31", "2027-01-01")).toBe(1);
    expect(daysBetween("2027-01-04", "2027-06-18")).toBe(165);
    expect(daysBetween("2027-03-27", "2027-03-29")).toBe(2);
    expect(daysBetween("2027-01-10", "2027-01-04")).toBe(-6);
    expect(addDays("2027-02-27", 2)).toBe("2027-03-01");
  });

  it("knows weekdays", () => {
    expect(isoWeekday("2027-01-04")).toBe(1);
    expect(isoWeekday("2027-01-10")).toBe(7);
  });

  it("rejects invalid dates", () => {
    expect(isValidLocalDate("2027-02-29")).toBe(false);
    expect(isValidLocalDate("2027-13-01")).toBe(false);
    expect(isValidLocalDate("27-01-01")).toBe(false);
    expect(isValidLocalDate("2028-02-29")).toBe(true);
    expect(() => daysBetween("nope", START)).toThrow(/Invalid local date/);
  });
});

describe("planPosition (S-05 AC1, AC2)", () => {
  it("is 'before' with a countdown until the start", () => {
    expect(planPosition("2026-12-17", START)).toEqual({
      status: "before",
      daysUntilStart: 18,
    });
    expect(planPosition("2027-01-03", START)).toEqual({
      status: "before",
      daysUntilStart: 1,
    });
  });

  it("maps days to plan weeks, Monday to Sunday", () => {
    expect(planPosition("2027-01-04", START)).toMatchObject({
      status: "active",
      week: 1,
      dayOfWeek: 1,
    });
    expect(planPosition("2027-01-10", START)).toMatchObject({
      status: "active",
      week: 1,
      dayOfWeek: 7,
      weekStart: "2027-01-04",
      weekEnd: "2027-01-10",
    });
    expect(planPosition("2027-01-11", START)).toMatchObject({
      week: 2,
      dayOfWeek: 1,
    });
    expect(planPosition("2027-03-29", START)).toMatchObject({ week: 13 });
    expect(planPosition("2027-06-20", START)).toMatchObject({
      week: 24,
      dayOfWeek: 7,
      weekEnd: "2027-06-20",
    });
  });

  it("is 'after' once Week 24 is over", () => {
    expect(planPosition("2027-06-21", START)).toEqual({
      status: "after",
      daysSinceEnd: 1,
    });
  });
});

describe("daysUntil", () => {
  it("counts down to the exam and goes to zero on the day", () => {
    expect(daysUntil("2027-06-17", "2027-06-18")).toBe(1);
    expect(daysUntil("2027-06-18", "2027-06-18")).toBe(0);
    expect(daysUntil("2027-06-19", "2027-06-18")).toBe(-1);
  });
});
