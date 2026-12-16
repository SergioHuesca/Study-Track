import "server-only";
import { and, asc, desc, eq, lte } from "drizzle-orm";
import type { LocalDate } from "@/domain/plan-calendar";
import type { SettingsInput } from "@/domain/settings";
import { getDb } from "../db/client";
import { dailyVisit, settings, weeklyGoal } from "../db/schema";

export type UserSettings = {
  examDate: LocalDate;
  planStart: LocalDate;
  timeZone: string;
};

export async function getSettings(
  userId: string,
): Promise<UserSettings | null> {
  const [row] = await getDb()
    .select({
      examDate: settings.examDate,
      planStart: settings.planStart,
      timeZone: settings.timeZone,
    })
    .from(settings)
    .where(eq(settings.userId, userId))
    .limit(1);
  return row ?? null;
}

/** The weekly goal in effect on `weekStart` (the latest row on or before it, else the first one). */
export async function getWeeklyGoalMinutes(
  userId: string,
  weekStart: LocalDate,
): Promise<number | null> {
  const db = getDb();
  const [inEffect] = await db
    .select({ goal: weeklyGoal.goalMinutes })
    .from(weeklyGoal)
    .where(
      and(
        eq(weeklyGoal.userId, userId),
        lte(weeklyGoal.effectiveFrom, weekStart),
      ),
    )
    .orderBy(desc(weeklyGoal.effectiveFrom))
    .limit(1);
  if (inEffect) return inEffect.goal;
  const [first] = await db
    .select({ goal: weeklyGoal.goalMinutes })
    .from(weeklyGoal)
    .where(eq(weeklyGoal.userId, userId))
    .orderBy(asc(weeklyGoal.effectiveFrom))
    .limit(1);
  return first?.goal ?? null;
}

/** First-run settings (S-20). Returns false if settings already existed (nothing is overwritten). */
export async function createInitialSettings(
  userId: string,
  input: SettingsInput,
): Promise<boolean> {
  return getDb().transaction(async (tx) => {
    const inserted = await tx
      .insert(settings)
      .values({
        userId,
        examDate: input.examDate,
        planStart: input.planStart,
        timeZone: input.timeZone,
      })
      .onConflictDoNothing()
      .returning({ userId: settings.userId });
    if (inserted.length === 0) return false;
    await tx
      .insert(weeklyGoal)
      .values({
        userId,
        effectiveFrom: input.planStart,
        goalMinutes: input.weeklyGoalMinutes,
      })
      .onConflictDoNothing();
    return true;
  });
}

/** One row per signed-in local day, for the weekly-use metric (S-05 AC5). */
export async function recordDailyVisit(
  userId: string,
  localDate: LocalDate,
): Promise<void> {
  await getDb()
    .insert(dailyVisit)
    .values({ userId, localDate })
    .onConflictDoNothing();
}
