import { describe, expect, it } from "vitest";
import {
  groupTimeZones,
  supportedTimeZones,
  timeZoneLabel,
} from "./time-zones";

describe("time zones", () => {
  it("lists UTC and Asia/Tokyo once and memoises the result", () => {
    const a = supportedTimeZones();
    expect(a.set.has("UTC")).toBe(true);
    expect(a.set.has("Asia/Tokyo")).toBe(true);
    expect(a.list.filter((z) => z === "UTC")).toHaveLength(1);
    expect(supportedTimeZones()).toBe(a);
  });

  it("groups by region, sorted, with prefix-less zones last", () => {
    const groups = groupTimeZones([
      "UTC",
      "Europe/Madrid",
      "Asia/Tokyo",
      "Asia/Seoul",
    ]);
    expect(groups).toEqual([
      { region: "Asia", zones: ["Asia/Seoul", "Asia/Tokyo"] },
      { region: "Europe", zones: ["Europe/Madrid"] },
      { region: "Other", zones: ["UTC"] },
    ]);
  });

  it("labels zones without the region prefix", () => {
    expect(timeZoneLabel("America/Argentina/Buenos_Aires")).toBe(
      "Argentina / Buenos Aires",
    );
    expect(timeZoneLabel("UTC")).toBe("UTC");
  });
});
