import { describe, expect, it } from "vitest";
import { directUrl } from "./direct-url";

describe("directUrl", () => {
  it("drops Neon's -pooler suffix from the endpoint host only", () => {
    expect(
      directUrl(
        "postgresql://u:p@ep-cool-1-pooler.ap-southeast-1.aws.neon.tech/neondb?sslmode=require",
      ),
    ).toBe(
      "postgresql://u:p@ep-cool-1.ap-southeast-1.aws.neon.tech/neondb?sslmode=require",
    );
  });

  it("leaves other URLs unchanged", () => {
    const url = "postgres://study:study@localhost:5432/study_track";
    expect(directUrl(url)).toBe(url);
  });
});
