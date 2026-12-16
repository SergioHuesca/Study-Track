import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getCurrentUser } from "@/server/require-user";
import { safeNextPath } from "@/server/safe-next-path";
import { SignInButton } from "./sign-in-button";

type Notice = { kind: "alert" | "status"; title: string; body: string };

function noticeFor(
  params: Record<string, string | string[] | undefined>,
): Notice | null {
  if (params.error === "not_allowed") {
    return {
      kind: "alert",
      title: "Access denied",
      body: "This GitHub account can't use Study-Track; it is private to its owner. Signed in to GitHub with another account? Sign out at github.com first, then try again.",
    };
  }
  if (params.error !== undefined) {
    return {
      kind: "alert",
      title: "Sign-in didn't finish",
      body: "GitHub sign-in was cancelled or failed. Please try again.",
    };
  }
  if (params.signedOut !== undefined) {
    return {
      kind: "status",
      title: "Signed out",
      body: "You have been signed out.",
    };
  }
  return null;
}

export async function generateMetadata({
  searchParams,
}: PageProps<"/sign-in">): Promise<Metadata> {
  const notice = noticeFor(await searchParams);
  return {
    title: notice
      ? `${notice.title} · Sign in · Study-Track`
      : "Sign in · Study-Track",
  };
}

export default async function SignInPage({
  searchParams,
}: PageProps<"/sign-in">) {
  const params = await searchParams;
  const next = safeNextPath(params.next);
  if (await getCurrentUser()) redirect(next);
  const notice = noticeFor(params);

  return (
    <main className="mx-auto flex w-full max-w-sm flex-1 flex-col justify-center gap-6 px-6 py-16">
      <div className="flex flex-col gap-2">
        <h1 className="text-3xl font-semibold tracking-tight">Study-Track</h1>
        <p className="text-zinc-700 dark:text-zinc-300">
          Your CCNA 200-301 study tracker.
        </p>
      </div>
      {notice && (
        <div
          role={notice.kind}
          className={
            notice.kind === "alert"
              ? "rounded-lg border border-red-300 bg-red-50 p-3 text-sm text-red-800 dark:border-red-800 dark:bg-red-950 dark:text-red-200"
              : "rounded-lg border border-zinc-300 bg-zinc-50 p-3 text-sm text-zinc-800 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-200"
          }
        >
          <p className="font-medium">{notice.title}</p>
          <p>{notice.body}</p>
        </div>
      )}
      <SignInButton next={next} />
    </main>
  );
}
