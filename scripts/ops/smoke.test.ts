import { afterEach, describe, expect, it, vi } from "vitest";
import { CHECKS, runCheck, smoke } from "./smoke";

afterEach(() => vi.unstubAllGlobals());

function respond(map: Record<string, Response>) {
  vi.stubGlobal(
    "fetch",
    vi.fn(async (url: URL, init: RequestInit) => {
      expect(init.redirect).toBe("manual");
      return map[url.pathname].clone();
    }),
  );
}

const healthy = {
  "/api/health": Response.json({ ok: true, db: true }),
  "/sign-in": new Response("<button>Sign in with GitHub</button>"),
  "/": new Response(null, {
    status: 307,
    headers: { location: "/sign-in?next=%2F" },
  }),
};

describe("smoke", () => {
  it("passes on a healthy deployment and sends the bypass header", async () => {
    respond(healthy);
    await smoke("https://app.example", "bypass-1", 1);
    const calls = vi.mocked(fetch).mock.calls;
    expect(calls).toHaveLength(CHECKS.length);
    expect(calls[0][1]?.headers).toEqual({
      "x-vercel-protection-bypass": "bypass-1",
      "x-health-check": "bypass-1",
    });
  });

  it("fails when the health check reports a problem", async () => {
    respond({
      ...healthy,
      "/api/health": Response.json({ ok: false }, { status: 503 }),
    });
    await expect(smoke("https://app.example", "bypass-1", 1)).rejects.toThrow(
      "/api/health: expected 200, got 503",
    );
  });

  it("fails when the health check skipped the database (token not accepted)", async () => {
    respond({ ...healthy, "/api/health": Response.json({ ok: true }) });
    await expect(smoke("https://app.example", "bypass-1", 1)).rejects.toThrow(
      '/api/health: body lacks "db":true',
    );
  });

  it("fails when / is not redirected to sign-in", async () => {
    respond({ ...healthy, "/": new Response("Today") });
    expect(await runCheck("https://app.example", CHECKS[2], {})).toBe(
      "/: expected 307, got 200",
    );
  });

  it("refuses non-https URLs", async () => {
    await expect(smoke("http://app.example", "bypass-1")).rejects.toThrow(
      "https",
    );
  });

  it("refuses to run without the bypass secret", async () => {
    await expect(smoke("https://app.example", "")).rejects.toThrow("bypass");
  });
});
