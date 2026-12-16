import { describe, expect, it } from "vitest";
import {
  isOAuthProxyCompletion,
  checkIdentity,
  isAllowedGithubId,
  NOT_ALLOWED,
  parseAllowedGithubIds,
} from "./auth-policy";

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

describe("checkIdentity", () => {
  const allowed = parseAllowedGithubIds("144957108");
  const github = (id: unknown, action = "create-user") => ({
    action,
    method: "oauth",
    oauth: { providerId: "github", profile: { id } },
  });

  it("allows the allow-listed GitHub profile for create, link and sign-in", () => {
    for (const action of ["create-user", "link-account", "sign-in"]) {
      expect(checkIdentity(github(144957108, action), allowed)).toBeUndefined();
    }
  });

  it("rejects other GitHub ids, missing profiles, other providers and non-OAuth methods", () => {
    expect(checkIdentity(github(1), allowed)).toEqual(NOT_ALLOWED);
    expect(
      checkIdentity(
        {
          action: "create-user",
          method: "oauth",
          oauth: { providerId: "github" },
        },
        allowed,
      ),
    ).toEqual(NOT_ALLOWED);
    expect(
      checkIdentity(
        {
          action: "create-user",
          method: "oauth",
          oauth: { providerId: "google", profile: { id: 144957108 } },
        },
        allowed,
      ),
    ).toEqual(NOT_ALLOWED);
    expect(
      checkIdentity(
        { action: "create-user", method: "email-password" },
        allowed,
      ),
    ).toEqual(NOT_ALLOWED);
  });
});

describe("isOAuthProxyCompletion", () => {
  it.each([
    "/api/auth/callback/github/oauth-proxy",
    "/api/auth/callback/github/oauth-proxy/",
    "/api/auth/callback/oauth-proxy/oauth-proxy",
    "/api/auth/oauth-proxy-callback",
    "/api/auth/callback/github%2FOAuth-Proxy",
    "/api/auth//callback/github/oauth-proxy",
  ])("matches %s", (p) => expect(isOAuthProxyCompletion(p)).toBe(true));

  it.each([
    "/api/auth/callback/github",
    "/api/auth/sign-in/social",
    "/api/auth/get-session",
  ])("leaves %s alone", (p) => expect(isOAuthProxyCompletion(p)).toBe(false));
});
