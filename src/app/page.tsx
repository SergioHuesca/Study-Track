import { signOut } from "@/server/actions/sign-out";
import { requireUser } from "@/server/require-user";
import { SignOutButton } from "./sign-out-button";

export default async function Home() {
  const user = await requireUser();
  return (
    <main className="mx-auto flex w-full max-w-2xl flex-1 flex-col justify-center gap-4 px-6 py-16">
      <h1 className="text-3xl font-semibold tracking-tight">Study-Track</h1>
      <p className="text-lg text-zinc-700 dark:text-zinc-300">
        Signed in as {user.name}. Your plan starts on Monday, January 4, 2027.
      </p>
      <form action={signOut}>
        <SignOutButton />
      </form>
    </main>
  );
}
