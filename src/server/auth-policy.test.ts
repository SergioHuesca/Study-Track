import { describe, expect, it } from "vitest";
import { isAllowedGithubId, parseAllowedGithubIds } from "./auth-policy";

describe("parseAllowedGithubIds", () => {
  it("parses a comma-separated list, ignoring spaces and empty entries", () => {
    expect([...parseAllowedGithubIds(" 144957108, ,42 ")]).toEqual([
      "144957108",
      "42",
    ]);
  });

  it("rejects usernames or emails, so the allow-list can only hold immutable ids", () => {
    expect(() => parseAllowedGithubIds("SergioHuesca")).toThrow(/numeric/);
    expect(() => parseAllowedGithubIds("1,a@b.c")).toThrow(/numeric/);
  });
});

describe("isAllowedGithubId", () => {
  const allowed = parseAllowedGithubIds("144957108");

  it("accepts the allow-listed id as a string or a number", () => {
    expect(isAllowedGithubId("144957108", allowed)).toBe(true);
    expect(isAllowedGithubId(144957108, allowed)).toBe(true);
  });

  it("refuses any other id, a missing id and non-scalar values", () => {
    expect(isAllowedGithubId("1", allowed)).toBe(false);
    expect(isAllowedGithubId(undefined, allowed)).toBe(false);
    expect(isAllowedGithubId(null, allowed)).toBe(false);
    expect(isAllowedGithubId(["144957108"], allowed)).toBe(false);
  });
});
