/**
 * Drives Better Auth's real GitHub OAuth flow in-process, with GitHub's token and
 * user endpoints faked, so tests exercise the same code path as a browser sign-in.
 */
import { vi } from "vitest";

type Handler = (request: Request) => Promise<Response>;

export type FakeGithubUser = {
  id: number;
  login: string;
  name: string;
  email: string;
};

function setCookiesToCookieHeader(res: Response): string {
  return res.headers
    .getSetCookie()
    .map((c) => c.split(";")[0])
    .join("; ");
}

export async function signInWithFakeGithub(
  handler: Handler,
  baseUrl: string,
  githubUser: FakeGithubUser,
): Promise<{ location: string; cookies: string }> {
  const start = await handler(
    new Request(`${baseUrl}/api/auth/sign-in/social`, {
      method: "POST",
      headers: { "content-type": "application/json", origin: baseUrl },
      body: JSON.stringify({
        provider: "github",
        callbackURL: "/",
        errorCallbackURL: "/sign-in",
      }),
    }),
  );
  const { url } = (await start.json()) as { url: string };
  const state = new URL(url).searchParams.get("state");
  if (!state) throw new Error("no OAuth state returned");

  const realFetch = globalThis.fetch;
  const fakeFetch = vi.fn(
    async (input: RequestInfo | URL, init?: RequestInit) => {
      const href =
        typeof input === "string"
          ? input
          : input instanceof URL
            ? input.href
            : input.url;
      const json = (body: unknown) =>
        new Response(JSON.stringify(body), {
          headers: { "content-type": "application/json" },
        });
      if (href.startsWith("https://github.com/login/oauth/access_token")) {
        return json({
          access_token: "fake-token",
          token_type: "bearer",
          scope: "read:user,user:email",
        });
      }
      if (href.startsWith("https://api.github.com/user/emails")) {
        return json([
          {
            email: githubUser.email,
            primary: true,
            verified: true,
            visibility: "public",
          },
        ]);
      }
      if (href.startsWith("https://api.github.com/user")) {
        return json({
          ...githubUser,
          avatar_url: "https://avatars.githubusercontent.com/u/1",
        });
      }
      return realFetch(input, init);
    },
  );
  vi.stubGlobal("fetch", fakeFetch);
  try {
    const callback = await handler(
      new Request(
        `${baseUrl}/api/auth/callback/github?code=fake-code&state=${state}`,
        {
          headers: { cookie: setCookiesToCookieHeader(start) },
        },
      ),
    );
    return {
      location: callback.headers.get("location") ?? "",
      cookies: setCookiesToCookieHeader(callback),
    };
  } finally {
    vi.unstubAllGlobals();
  }
}
