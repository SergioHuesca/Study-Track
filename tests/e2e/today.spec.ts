import { expect, expectAccessible, test } from "./fixtures";

/** A local date (YYYY-MM-DD) `days` from today, in the browser's (UTC in CI) calendar. */
function isoDate(base: Date, days: number): string {
  const d = new Date(
    Date.UTC(base.getUTCFullYear(), base.getUTCMonth(), base.getUTCDate()),
  );
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

/** The Monday of the current UTC week, shifted by `weeks`. */
function monday(weeks: number): string {
  const now = new Date();
  const back = (now.getUTCDay() + 6) % 7;
  return isoDate(now, -back + weeks * 7);
}

async function onboard(
  page: import("@playwright/test").Page,
  planStart: string,
) {
  await page.goto("/onboarding");
  await page.getByLabel("Time zone").selectOption("UTC");
  await page.getByLabel("Plan start (a Monday)").fill(planStart);
  await page.getByRole("button", { name: "Start tracking" }).click();
  await expect(page).toHaveURL("/");
}

test("first sign-in goes through onboarding with the plan defaults (S-20)", async ({
  signedIn: page,
}) => {
  await page.goto("/");
  await expect(page).toHaveURL("/onboarding");
  await expect(page.getByLabel("Plan start (a Monday)")).toHaveValue(
    "2027-01-04",
  );
  await expect(
    page.getByText("Mon, Jan 4, 2027. Week 1 starts that day."),
  ).toBeVisible();
  await expect(page.getByLabel("Exam date")).toHaveValue("2027-06-18");
  await expect(page.getByLabel("Weekly goal (minutes)")).toHaveValue("360");
  await expectAccessible(page);
});

test("Today during the plan shows the week, its goal and the exam countdown (S-05)", async ({
  signedIn: page,
}) => {
  await onboard(page, monday(0));
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(
    "Week 1 of 24",
  );
  await expect(
    page.getByText(/^Exam in \d+ days · Fri, Jun 18, 2027$/),
  ).toBeVisible();
  await expect(page.getByText("Goal this week: 6 h")).toBeVisible();
  await expect(page.getByText(/^Next up:/)).toBeVisible();
  await expect(
    page.getByRole("region", { name: /./ }).getByRole("listitem").first(),
  ).toBeVisible();
  await expectAccessible(page);
});

test("Today before the plan counts down to the start, not twice (S-05)", async ({
  signedIn: page,
}) => {
  await onboard(page, monday(2));
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(
    /^Your plan starts in \d+ days?$/,
  );
  await expect(page.getByText("Exam: Fri, Jun 18, 2027")).toBeVisible();
  await expect(page.getByText(/Exam in \d+ days/)).toHaveCount(0);
});

test("a failed submit keeps the typed values and focuses the first invalid field (S-20)", async ({
  signedIn: page,
}) => {
  await page.goto("/onboarding");
  await page.getByLabel("Weekly goal (minutes)").fill("420");
  await page.getByLabel("Exam date").fill("2026-12-01");
  await page.getByRole("button", { name: "Start tracking" }).click();
  await expect(
    page.getByText("The exam date must be after the plan start"),
  ).toBeVisible();
  await expect(page.getByLabel("Exam date")).toHaveAttribute(
    "aria-invalid",
    "true",
  );
  await expect(page.getByLabel("Exam date")).toBeFocused();
  await expect(page.getByLabel("Exam date")).toHaveValue("2026-12-01");
  await expect(page.getByLabel("Weekly goal (minutes)")).toHaveValue("420");
  await expect(page).toHaveURL("/onboarding");
});

test("the start-date hint flags a day that is not a Monday", async ({
  signedIn: page,
}) => {
  await page.goto("/onboarding");
  await page.getByLabel("Plan start (a Monday)").fill("2027-01-06");
  await expect(
    page.getByText("Wed, Jan 6, 2027 is not a Monday. Pick a Monday."),
  ).toBeVisible();
});

test("onboarding is shown only once", async ({ signedIn: page }) => {
  await onboard(page, monday(0));
  await page.goto("/onboarding");
  await expect(page).toHaveURL("/");
});
