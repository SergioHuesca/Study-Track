import AxeBuilder from "@axe-core/playwright";
import { test as base, expect, type Page } from "@playwright/test";
import { Client } from "pg";
import { E2E_BASE_URL, E2E_ENV } from "../../playwright.config";
import { createUserWithSession, sessionCookieName } from "../support/session";

async function resetData() {
  const client = new Client({ connectionString: E2E_ENV.DATABASE_URL });
  await client.connect();
  await client.query(
    `TRUNCATE "user", session, account, verification, rate_limit, settings, weekly_goal, daily_visit CASCADE`,
  );
  await client.end();
}

/** Fails on serious or critical axe violations (docs/04 §4). */
export async function expectAccessible(page: Page) {
  const results = await new AxeBuilder({ page }).analyze();
  const serious = results.violations.filter(
    (v) => v.impact === "serious" || v.impact === "critical",
  );
  expect(serious.map((v) => `${v.id}: ${v.help}`)).toEqual([]);
}

export const test = base.extend<{ signedIn: Page }>({
  page: async ({ page }, provide) => {
    await resetData();
    await provide(page);
  },
  signedIn: async ({ page, context }, provide) => {
    const session = await createUserWithSession({
      databaseUrl: E2E_ENV.DATABASE_URL,
      secret: E2E_ENV.BETTER_AUTH_SECRET,
      githubId: E2E_ENV.ALLOWED_GITHUB_IDS,
      name: "Sergio",
    });
    await context.addCookies([
      {
        name: sessionCookieName(E2E_BASE_URL),
        value: session.cookieValue,
        url: E2E_BASE_URL,
        httpOnly: true,
        sameSite: "Lax",
      },
    ]);
    await provide(page);
  },
});

export { expect };
