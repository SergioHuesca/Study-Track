import { describe, expect, it } from "vitest";
import { formatLocalDate, plural } from "./format";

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
