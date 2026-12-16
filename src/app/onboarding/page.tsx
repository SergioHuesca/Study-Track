import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { supportedTimeZones } from "@/domain/time-zones";
import { getSettings } from "@/server/repositories/settings";
import { requireUser } from "@/server/require-user";
import { OnboardingForm } from "./onboarding-form";

export const metadata: Metadata = { title: "Set up · Study-Track" };

export default async function OnboardingPage() {
  const user = await requireUser();
  if (await getSettings(user.id)) redirect("/");
  const timeZones = [...supportedTimeZones().list];

  return (
    <main className="mx-auto flex w-full max-w-md flex-1 flex-col gap-6 px-6 py-12">
      <div className="flex flex-col gap-2">
        <h1 className="text-3xl font-semibold tracking-tight">
          Welcome, {user.name}
        </h1>
        <p className="text-zinc-700 dark:text-zinc-300">
          Confirm a few details so Study-Track can follow your 24-week plan.
        </p>
      </div>
      <OnboardingForm timeZones={timeZones} />
    </main>
  );
}
