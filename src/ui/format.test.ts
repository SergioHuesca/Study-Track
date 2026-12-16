import { describe, expect, it } from "vitest";
import { formatLocalDate, formatMinutes, plural } from "./format";

describe("formatLocalDate", () => {
  it("formats the calendar date without shifting it by a time zone", () => {
    expect(formatLocalDate("2027-01-04")).toBe("Mon, Jan 4");
    expect(formatLocalDate("2027-06-18", { year: true })).toBe(
      "Fri, Jun 18, 2027",
    );
  });
});

describe("plural", () => {
  it("handles one and many", () => {
    expect(plural(1, "day")).toBe("1 day");
    expect(plural(18, "day")).toBe("18 days");
    expect(plural(2, "activity", "activities")).toBe("2 activities");
  });
});

describe("formatMinutes", () => {
  it("formats hours and minutes", () => {
    expect(formatMinutes(360)).toBe("6 h");
    expect(formatMinutes(100)).toBe("1 h 40 min");
    expect(formatMinutes(45)).toBe("45 min");
    expect(formatMinutes(0)).toBe("0 min");
  });
});
