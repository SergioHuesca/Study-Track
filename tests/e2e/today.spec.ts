import { expect, expectAccessible, test } from "./fixtures";

test("first sign-in goes through onboarding, then Today shows the plan and countdown (S-20, S-05)", async ({
  signedIn: page,
}) => {
  await page.goto("/");
  await expect(page).toHaveURL("/onboarding");
  await expect(page.getByLabel("Plan start (a Monday)")).toHaveValue(
    "2027-01-04",
  );
  await expect(page.getByLabel("Exam date")).toHaveValue("2027-06-18");
  await expect(page.getByLabel("Weekly goal (minutes)")).toHaveValue("360");
  await expectAccessible(page);

  await page.getByRole("button", { name: "Start tracking" }).click();
  await expect(page).toHaveURL("/");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(
    /Your plan starts in \d+ days?|Week \d+ of 24|You finished the 24-week plan/,
  );
  await expect(
    page.getByText(/days? to the exam|Exam day|Exam date has passed/),
  ).toBeVisible();
  await expect(page.getByText("Fri, Jun 18, 2027")).toBeVisible();
  await expect(page.getByRole("listitem").first()).toBeVisible();
  await expectAccessible(page);
});

test("onboarding rejects an exam date before the plan start (S-06 AC2)", async ({
  signedIn: page,
}) => {
  await page.goto("/onboarding");
  await page.getByLabel("Exam date").fill("2026-12-01");
  await page.getByRole("button", { name: "Start tracking" }).click();
  await expect(
    page.getByText("The exam date must be after the plan start"),
  ).toBeVisible();
  await expect(page.getByLabel("Exam date")).toHaveAttribute(
    "aria-invalid",
    "true",
  );
  await expect(page).toHaveURL("/onboarding");
});

test("onboarding is shown only once", async ({ signedIn: page }) => {
  await page.goto("/onboarding");
  await page.getByRole("button", { name: "Start tracking" }).click();
  await expect(page).toHaveURL("/");
  await page.goto("/onboarding");
  await expect(page).toHaveURL("/");
});
