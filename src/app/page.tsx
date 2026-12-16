import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { weeks } from "@/content/curriculum";
import { daysUntil, planPosition, toLocalDate } from "@/domain/plan-calendar";
import {
  getSettings,
  getWeeklyGoalMinutes,
  recordDailyVisit,
} from "@/server/repositories/settings";
import { requireUser } from "@/server/require-user";
import { formatLocalDate, plural } from "@/ui/format";
import { WeekChecklist } from "@/ui/week-checklist";
import { signOut } from "@/server/actions/sign-out";
import { SignOutButton } from "./sign-out-button";

export const metadata: Metadata = { title: "Today · Study-Track" };

function Countdown({ today, examDate }: { today: string; examDate: string }) {
  const days = daysUntil(today, examDate);
  const text =
    days > 0
      ? `${plural(days, "day")} to the exam`
      : days === 0
        ? "Exam day. Good luck!"
        : "Exam date has passed";
  return (
    <section
      aria-labelledby="countdown"
      className="rounded-xl bg-zinc-900 p-5 text-white dark:bg-zinc-100 dark:text-zinc-900"
    >
      <h2 id="countdown" className="text-sm font-medium opacity-80">
        CCNA 200-301
      </h2>
      <p className="text-3xl font-semibold tracking-tight">{text}</p>
      <p className="text-sm opacity-80">
        {formatLocalDate(examDate, { year: true })}
      </p>
    </section>
  );
}

export default async function TodayPage() {
  const user = await requireUser();
  const settings = await getSettings(user.id);
  if (!settings) redirect("/onboarding");

  const today = toLocalDate(new Date(), settings.timeZone);
  await recordDailyVisit(user.id, today);
  const position = planPosition(today, settings.planStart);

  let heading: string;
  let subheading: string;
  let week = weeks[0];
  if (position.status === "before") {
    heading = `Your plan starts in ${plural(position.daysUntilStart, "day")}`;
    subheading = `Week 1 begins ${formatLocalDate(settings.planStart, { year: true })}. Use the time to get set up.`;
  } else if (position.status === "active") {
    week = weeks[position.week];
    heading = `Week ${position.week} of 24`;
    subheading = `${formatLocalDate(position.weekStart)} – ${formatLocalDate(position.weekEnd)}`;
  } else {
    heading = "You finished the 24-week plan";
    subheading =
      "Every week is complete on the calendar. Review weak topics until the exam.";
  }

  const goal =
    position.status === "active"
      ? (week.goalMinutes ??
        (await getWeeklyGoalMinutes(user.id, position.weekStart)))
      : null;

  return (
    <div className="mx-auto flex w-full max-w-2xl flex-1 flex-col gap-6 px-4 py-6 sm:px-6 sm:py-10">
      <header className="flex items-center justify-between gap-4">
        <p className="font-semibold">Study-Track</p>
        <form action={signOut}>
          <SignOutButton />
        </form>
      </header>
      <main className="flex flex-col gap-6">
        <div className="flex flex-col gap-1">
          <h1 className="text-3xl font-semibold tracking-tight">{heading}</h1>
          <p className="text-zinc-700 dark:text-zinc-300">{subheading}</p>
        </div>
        <Countdown today={today} examDate={settings.examDate} />
        {position.status !== "after" && (
          <section aria-labelledby="this-week" className="flex flex-col gap-3">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <h2 id="this-week" className="text-xl font-semibold" lang="es">
                {week.title}
              </h2>
              {goal !== null && (
                <p className="text-sm text-zinc-700 dark:text-zinc-300">
                  Goal: {plural(Math.round((goal / 60) * 10) / 10, "hour")}
                </p>
              )}
            </div>
            <WeekChecklist week={week} />
          </section>
        )}
      </main>
    </div>
  );
}
