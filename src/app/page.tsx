import { signOut } from "@/server/actions/sign-out";
import { requireUser } from "@/server/require-user";

export default async function Home() {
  const user = await requireUser();
  return (
    <main className="mx-auto flex w-full max-w-2xl flex-1 flex-col justify-center gap-4 px-6 py-16">
      <h1 className="text-3xl font-semibold tracking-tight">Study-Track</h1>
      <p className="text-lg text-zinc-700 dark:text-zinc-300">
        Signed in as {user.name}. Your plan starts on Monday, January 4, 2027.
      </p>
      <form action={signOut}>
        <button
          type="submit"
          className="min-h-11 rounded-lg border border-zinc-300 px-4 font-medium hover:bg-zinc-100 focus-visible:outline-2 focus-visible:outline-offset-2 dark:border-zinc-700 dark:hover:bg-zinc-900"
        >
          Sign out
        </button>
      </form>
    </main>
  );
}
