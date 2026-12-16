import { toNextJsHandler } from "better-auth/next-js";
import { getAuth } from "@/server/auth";
import { isOAuthProxyCompletion } from "@/server/auth-policy";

export async function GET(request: Request) {
  if (
    process.env.VERCEL_ENV === "production" &&
    isOAuthProxyCompletion(new URL(request.url).pathname)
  ) {
    return new Response("Not found", { status: 404 });
  }
  return toNextJsHandler(getAuth()).GET(request);
}

export async function POST(request: Request) {
  return toNextJsHandler(getAuth()).POST(request);
}
