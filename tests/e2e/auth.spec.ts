import { expect, expectAccessible, test } from "./fixtures";
import { E2E_ENV } from "../../playwright.config";

test("a visitor is sent to sign-in, with an accessible page (S-03 AC1)", async ({
  page,
}) => {
  await page.goto("/weeks/3");
  await expect(page).toHaveURL(/\/sign-in\?next=%2Fweeks%2F3$/);
  await expect(
    page.getByRole("button", { name: "Sign in with GitHub" }),
  ).toBeVisible();
  await expectAccessible(page);
});

test("a refused account sees why (S-03 AC3)", async ({ page }) => {
  await page.goto("/sign-in?error=not_allowed");
  await expect(
    page.getByRole("alert").filter({ hasText: "Access denied" }),
  ).toBeVisible();
  await expect(page).toHaveTitle(/Access denied/);
});

test("signing out ends the session (S-03 AC4)", async ({ signedIn: page }) => {
  await page.goto("/onboarding");
  await page.getByRole("button", { name: "Start tracking" }).click();
  await expect(page).toHaveURL("/");
  await page.getByRole("button", { name: "Sign out" }).click();
  await expect(page).toHaveURL(/\/sign-in\?signedOut=1/);
  await expect(page.getByRole("status").first()).toContainText("signed out");
  await page.goto("/");
  await expect(page).toHaveURL(/\/sign-in/);
});

test("the health check is public and reports ok (S-02 smoke)", async ({
  request,
}) => {
  const res = await request.get("/api/health");
  expect(res.status()).toBe(200);
  expect(res.headers()["cache-control"]).toContain("no-store");
  expect(await res.json()).toEqual({ ok: true });
});

test("only the release token makes the health check touch the database", async ({
  request,
}) => {
  const wrong = await request.get("/api/health", {
    headers: { "x-health-check": "guess" },
  });
  expect(await wrong.json()).toEqual({ ok: true });
  const deep = await request.get("/api/health", {
    headers: { "x-health-check": E2E_ENV.VERCEL_AUTOMATION_BYPASS_SECRET },
  });
  expect(deep.status()).toBe(200);
  expect(await deep.json()).toEqual({ ok: true, db: true });
});
