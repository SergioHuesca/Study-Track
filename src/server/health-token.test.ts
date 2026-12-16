import { describe, expect, it } from "vitest";
import { isDeepHealthCheck } from "./health-token";

describe("isDeepHealthCheck", () => {
  it("accepts the exact secret", () => {
    expect(isDeepHealthCheck("s3cret-value", "s3cret-value")).toBe(true);
  });
  it("rejects a wrong or partial value", () => {
    expect(isDeepHealthCheck("s3cret", "s3cret-value")).toBe(false);
    expect(isDeepHealthCheck("S3CRET-VALUE", "s3cret-value")).toBe(false);
  });
  it("rejects when either side is missing", () => {
    expect(isDeepHealthCheck(null, "s3cret-value")).toBe(false);
    expect(isDeepHealthCheck("", "s3cret-value")).toBe(false);
    expect(isDeepHealthCheck("anything", undefined)).toBe(false);
    expect(isDeepHealthCheck("anything", "")).toBe(false);
  });
});
