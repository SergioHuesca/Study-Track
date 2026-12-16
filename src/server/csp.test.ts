import { describe, expect, it } from "vitest";
import { buildCsp, isPublicPath } from "./csp";

describe("buildCsp", () => {
  it("allows only nonce'd scripts, no framing, no plugins", () => {
    const csp = buildCsp("abc123", { isDev: false });
    expect(csp).toContain("script-src 'self' 'nonce-abc123' 'strict-dynamic'");
    expect(csp).toContain("frame-ancestors 'none'");
    expect(csp).toContain("object-src 'none'");
    expect(csp).toContain("upgrade-insecure-requests");
    expect(csp).not.toContain("unsafe-eval");
  });

  it("allows eval only in development (React dev tooling)", () => {
    expect(buildCsp("n", { isDev: true })).toContain("'unsafe-eval'");
    expect(buildCsp("n", { isDev: true })).not.toContain(
      "upgrade-insecure-requests",
    );
  });
});

describe("isPublicPath", () => {
  it("keeps only sign-in, the health check and the auth endpoints public", () => {
    expect(isPublicPath("/sign-in")).toBe(true);
    expect(isPublicPath("/api/auth/callback/github")).toBe(true);
    expect(isPublicPath("/api/health")).toBe(true);
    expect(isPublicPath("/api/healthz")).toBe(false);
    expect(isPublicPath("/")).toBe(false);
    expect(isPublicPath("/sign-in-evil")).toBe(false);
    expect(isPublicPath("/api/other")).toBe(false);
  });
});
