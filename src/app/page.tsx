import type { Metadata } from "next";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { weeks } from "@/content/curriculum";
import {
  daysUntil,
  PLAN_WEEKS,
  planPosition,
  toLocalDate,
} from "@/domain/plan-calendar";
import { isValidTimeZone } from "@/domain/settings";
import {
  getSettings,
  getWeeklyGoalMinutes,
  recordDailyVisit,
} from "@/server/repositories/settings";
import { requireUser } from "@/server/require-user";
import { signOut } from "@/server/actions/sign-out";
import { formatLocalDate, formatMinutes, plural } from "@/ui/format";
import { WeekChecklist } from "@/ui/week-checklist";
import { SignOutButton } from "./sign-out-button";

export const metadata: Metadata = { title: "Today · Study-Track" };

const WEEK_BY_NUMBER = new Map(weeks.map((w) => [w.number, w]));

function isPrefetch(h: Headers): boolean {
  return (
    h.get("next-router-prefetch") !== null ||
    h.get("purpose") === "prefetch" ||
    h.get("sec-purpose")?.includes("prefetch") === true
  );
}

/** The visit metric must never break the page (S-05 AC5). */
async function recordVisitSafely(userId: string, today: string) {
  try {
    await recordDailyVisit(userId, today);
  } catch (error) {
    console.error(
      JSON.stringify({
        event: "today.record_visit_failed",
        message: error instanceof Error ? error.message : String(error),
      }),
    );
  }
}

function examLine(today: string, examDate: string): string {
  const days = daysUntil(today, examDate);
  const date = formatLocalDate(examDate, { year: true });
  if (days > 0) return `Exam in ${plural(days, "day")} · ${date}`;
  if (days === 0) return `Exam day, ${date}. Good luck!`;
  return `Exam date ${date} has passed`;
}

export default async function TodayPage() {
  const user = await requireUser();
  const settings = await getSettings(user.id);
  if (!settings) redirect("/onboarding");

  const timeZone = isValidTimeZone(settings.timeZone)
    ? settings.timeZone
    : "UTC";
  const today = toLocalDate(new Date(), timeZone);
  if (!isPrefetch(await headers())) await recordVisitSafely(user.id, today);
  const position = planPosition(today, settings.planStart);

  let heading: string;
  let subheading: string;
  let week = WEEK_BY_NUMBER.get(0)!;
  let goal: number | null = null;

  if (position.status === "before") {
    heading = `Your plan starts in ${plural(position.daysUntilStart, "day")}`;
    subheading = `Week 1 begins ${formatLocalDate(settings.planStart, { year: true })}. Until then, get set up.`;
  } else if (position.status === "active") {
    week = WEEK_BY_NUMBER.get(position.week) ?? week;
    heading = `Week ${position.week} of ${PLAN_WEEKS}`;
    subheading = `${formatLocalDate(position.weekStart)} – ${formatLocalDate(position.weekEnd)}`;
    const userGoal = await getWeeklyGoalMinutes(user.id, position.weekStart);
    // A lighter curriculum week (e.g. a review week) caps the personal goal.
    goal =
      userGoal === null
        ? (week.goalMinutes ?? null)
        : Math.min(week.goalMinutes ?? Infinity, userGoal);
  } else {
    heading = `You finished the ${PLAN_WEEKS}-week plan`;
    subheading =
      "Every planned week is behind you. Spend the remaining time on weak topics and full practice exams.";
  }

  const nextUp = position.status === "after" ? undefined : week.items[0];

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
          <p className="text-sm text-zinc-600 dark:text-zinc-400">
            {position.status === "before"
              ? `Exam: ${formatLocalDate(settings.examDate, { year: true })}`
              : examLine(today, settings.examDate)}
          </p>
        </div>
        {nextUp && (
          <p className="rounded-lg bg-zinc-100 px-4 py-3 dark:bg-zinc-800">
            <span className="font-medium">Next up: </span>
            <span lang={nextUp.lang ?? "es"}>{nextUp.title}</span>
          </p>
        )}
        {position.status !== "after" && (
          <section aria-labelledby="this-week" className="flex flex-col gap-3">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <h2 id="this-week" className="text-xl font-semibold" lang="es">
                {week.title}
              </h2>
              {goal !== null && (
                <p className="text-sm text-zinc-700 dark:text-zinc-300">
                  Goal this week: {formatMinutes(goal)}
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
