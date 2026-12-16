import { NextRequest } from "next/server";
import { describe, expect, it } from "vitest";
import { proxy } from "./proxy";

const req = (path: string, cookie?: string) =>
  new NextRequest(
    new URL(path, "http://localhost:3000"),
    cookie ? { headers: { cookie } } : undefined,
  );

describe("proxy (S-03 AC1)", () => {
  it("redirects a visitor without a session cookie to /sign-in, keeping the deep link", () => {
    const res = proxy(req("/weeks/3?x=1"));
    expect(res.status).toBe(307);
    expect(res.headers.get("location")).toBe(
      "http://localhost:3000/sign-in?next=%2Fweeks%2F3%3Fx%3D1",
    );
    expect(res.headers.get("content-security-policy")).toContain(
      "frame-ancestors 'none'",
    );
  });

  it("redirects / to plain /sign-in", () => {
    expect(proxy(req("/")).headers.get("location")).toBe(
      "http://localhost:3000/sign-in",
    );
  });

  it("lets public paths through with a nonce'd CSP", () => {
    const res = proxy(req("/sign-in"));
    expect(res.headers.get("location")).toBeNull();
    expect(res.headers.get("content-security-policy")).toMatch(
      /script-src 'self' 'nonce-[A-Za-z0-9+/=]+' 'strict-dynamic'/,
    );
  });

  it("lets a request with a session cookie through (the server re-checks it)", () => {
    const res = proxy(req("/", "better-auth.session_token=abc.def"));
    expect(res.headers.get("location")).toBeNull();
  });

  it("uses a fresh nonce per request", () => {
    const a = proxy(req("/sign-in")).headers.get("content-security-policy");
    const b = proxy(req("/sign-in")).headers.get("content-security-policy");
    expect(a).not.toBe(b);
  });
});
