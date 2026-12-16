import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getCurrentUser } from "@/server/require-user";
import { safeNextPath } from "@/server/safe-next-path";
import { SignInButton } from "./sign-in-button";

export const metadata: Metadata = { title: "Sign in · Study-Track" };

export default async function SignInPage({
  searchParams,
}: PageProps<"/sign-in">) {
  const params = await searchParams;
  const next = safeNextPath(params.next);
  if (await getCurrentUser()) redirect(next);

  const denied = params.error !== undefined;

  return (
    <main className="mx-auto flex w-full max-w-sm flex-1 flex-col justify-center gap-6 px-6 py-16">
      <div className="flex flex-col gap-2">
        <h1 className="text-3xl font-semibold tracking-tight">Study-Track</h1>
        <p className="text-zinc-700 dark:text-zinc-300">
          Your CCNA 200-301 study tracker.
        </p>
      </div>
      {denied && (
        <p
          role="alert"
          className="rounded-lg border border-red-300 bg-red-50 p-3 text-sm text-red-800 dark:border-red-800 dark:bg-red-950 dark:text-red-200"
        >
          This account can&apos;t use Study-Track. It is private to its owner.
        </p>
      )}
      <SignInButton next={next} />
    </main>
  );
}
