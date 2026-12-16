import { Client } from "pg";
import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { DEFAULT_SETTINGS } from "@/domain/settings";
import { closeDb } from "@/server/db/client";
import {
  createInitialSettings,
  getSettings,
  getWeeklyGoalMinutes,
  recordDailyVisit,
} from "@/server/repositories/settings";
import { createUserWithSession } from "../support/session";

const databaseUrl = process.env.DATABASE_URL!;
const secret = process.env.BETTER_AUTH_SECRET!;

async function sql<T = Record<string, unknown>>(
  text: string,
  params: unknown[] = [],
): Promise<T[]> {
  const client = new Client({ connectionString: databaseUrl });
  await client.connect();
  try {
    return (await client.query(text, params)).rows as T[];
  } finally {
    await client.end();
  }
}

let userId: string;

beforeEach(async () => {
  await sql(
    `TRUNCATE "user", session, account, verification, rate_limit, settings, weekly_goal, daily_visit CASCADE`,
  );
  userId = (
    await createUserWithSession({ databaseUrl, secret, githubId: "144957108" })
  ).userId;
});

afterAll(async () => {
  await closeDb();
});

describe("settings repository (S-20)", () => {
  it("has no settings before onboarding", async () => {
    expect(await getSettings(userId)).toBeNull();
    expect(await getWeeklyGoalMinutes(userId, "2027-01-04")).toBeNull();
  });

  it("creates settings and the first weekly goal once, never overwriting", async () => {
    expect(await createInitialSettings(userId, { ...DEFAULT_SETTINGS })).toBe(
      true,
    );
    expect(await getSettings(userId)).toEqual({
      examDate: "2027-06-18",
      planStart: "2027-01-04",
      timeZone: "Asia/Tokyo",
    });
    expect(
      await createInitialSettings(userId, {
        ...DEFAULT_SETTINGS,
        timeZone: "UTC",
        weeklyGoalMinutes: 60,
      }),
    ).toBe(false);
    expect((await getSettings(userId))?.timeZone).toBe("Asia/Tokyo");
    expect(await getWeeklyGoalMinutes(userId, "2027-01-04")).toBe(360);
  });

  it("uses the goal in effect on a week's Monday", async () => {
    await createInitialSettings(userId, { ...DEFAULT_SETTINGS });
    await sql(
      `INSERT INTO weekly_goal (user_id, effective_from, goal_min) VALUES ($1, '2027-03-01', 480)`,
      [userId],
    );
    expect(await getWeeklyGoalMinutes(userId, "2027-02-22")).toBe(360);
    expect(await getWeeklyGoalMinutes(userId, "2027-03-01")).toBe(480);
    expect(await getWeeklyGoalMinutes(userId, "2026-12-28")).toBe(360); // before the first row: first goal
  });

  it("records one visit per local day", async () => {
    await recordDailyVisit(userId, "2027-01-04");
    await recordDailyVisit(userId, "2027-01-04");
    await recordDailyVisit(userId, "2027-01-05");
    expect(
      await sql(`SELECT local_date FROM daily_visit WHERE user_id = $1`, [
        userId,
      ]),
    ).toHaveLength(2);
  });

  it("rejects out-of-range goals at the database level", async () => {
    await expect(
      sql(
        `INSERT INTO weekly_goal (user_id, effective_from, goal_min) VALUES ($1, '2027-01-04', 5)`,
        [userId],
      ),
    ).rejects.toThrow(/weekly_goal_range/);
  });

  it("deletes a user's data with the user", async () => {
    await createInitialSettings(userId, { ...DEFAULT_SETTINGS });
    await recordDailyVisit(userId, "2027-01-04");
    await sql(`DELETE FROM "user" WHERE id = $1`, [userId]);
    expect(await sql(`SELECT 1 FROM settings`)).toHaveLength(0);
    expect(await sql(`SELECT 1 FROM weekly_goal`)).toHaveLength(0);
    expect(await sql(`SELECT 1 FROM daily_visit`)).toHaveLength(0);
  });
});

describe("settings constraints (defence in depth)", () => {
  const insert = (examDate: string, planStart: string, timeZone = "UTC") =>
    sql(
      `INSERT INTO settings (user_id, exam_date, plan_start, time_zone) VALUES ($1, $2, $3, $4)`,
      [userId, examDate, planStart, timeZone],
    );

  it("refuses an exam date on or before the plan start", async () => {
    await expect(insert("2027-01-04", "2027-01-04")).rejects.toThrow(
      /settings_exam_after_start/,
    );
  });

  it("refuses a plan start that is not a Monday", async () => {
    await expect(insert("2027-06-18", "2027-01-05")).rejects.toThrow(
      /settings_start_monday/,
    );
  });

  it("refuses an over-long time zone", async () => {
    await expect(
      insert("2027-06-18", "2027-01-04", "X".repeat(65)),
    ).rejects.toThrow(/settings_time_zone_len/);
  });
});
