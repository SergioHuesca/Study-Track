"use client";

import { useState } from "react";
import { authClient } from "@/lib/auth-client";

export function SignInButton({ next }: { next: string }) {
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function signIn() {
    setPending(true);
    setError(null);
    const { error } = await authClient.signIn.social({
      provider: "github",
      callbackURL: next,
      errorCallbackURL: "/sign-in?error=denied",
    });
    if (error) {
      setError("Sign-in could not start. Please try again.");
      setPending(false);
    }
  }

  return (
    <div className="flex flex-col gap-3">
      <button
        type="button"
        onClick={signIn}
        disabled={pending}
        className="inline-flex min-h-11 items-center justify-center rounded-lg bg-zinc-900 px-5 font-medium text-white hover:bg-zinc-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-zinc-900 disabled:opacity-60 dark:bg-zinc-100 dark:text-zinc-900 dark:hover:bg-zinc-300 dark:focus-visible:outline-zinc-100"
      >
        {pending ? "Redirecting to GitHub…" : "Sign in with GitHub"}
      </button>
      <p
        role="status"
        aria-live="polite"
        className="text-sm text-red-700 dark:text-red-400"
      >
        {error}
      </p>
    </div>
  );
}
