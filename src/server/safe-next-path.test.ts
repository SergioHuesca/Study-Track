import { describe, expect, it } from "vitest";
import { safeNextPath } from "./safe-next-path";

describe("safeNextPath", () => {
  it("keeps same-site paths", () => {
    expect(safeNextPath("/weeks/5?x=1")).toBe("/weeks/5?x=1");
  });

  it("falls back to / for missing, external, protocol-relative or looping targets", () => {
    for (const v of [
      undefined,
      "",
      "https://evil.example",
      "//evil.example",
      "/\\evil.example",
      "/\t/evil.example",
      "/\n/evil.example",
      "/\u0000/evil.example",
      "/sign-in",
      "/sign-in?next=/x",
      "weeks",
    ]) {
      expect(safeNextPath(v)).toBe("/");
    }
    expect(safeNextPath(["/a", "/b"])).toBe("/a");
  });
});
