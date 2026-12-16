import { defineConfig, devices } from "@playwright/test";

/** E2E runs against a production build with a dedicated, disposable database. */
export const E2E_PORT = 3200;
export const E2E_BASE_URL = `http://localhost:${E2E_PORT}`;
export const E2E_ENV = {
  DATABASE_URL:
    process.env.E2E_DATABASE_URL ??
    "postgres://study@localhost:5432/study_track_e2e",
  BETTER_AUTH_SECRET: "e2e-secret-e2e-secret-e2e-secret-012345",
  BETTER_AUTH_URL: E2E_BASE_URL,
  GITHUB_CLIENT_ID: "e2e-client-id",
  GITHUB_CLIENT_SECRET: "e2e-client-secret",
  ALLOWED_GITHUB_IDS: "144957108",
  // Stands in for the Vercel system variable so the deep health check can be tested.
  VERCEL_AUTOMATION_BYPASS_SECRET: "e2e-health-check-token",
};

export default defineConfig({
  testDir: "tests/e2e",
  fullyParallel: false,
  workers: 1, // tests share one database and reset it per test
  forbidOnly: !!process.env.CI,
  retries: 0,
  reporter: process.env.CI ? [["github"], ["list"]] : "list",
  globalSetup: "./tests/e2e/global-setup.ts",
  use: {
    baseURL: E2E_BASE_URL,
    trace: "off",
    ...(process.env.PW_CHROMIUM_PATH
      ? { launchOptions: { executablePath: process.env.PW_CHROMIUM_PATH } }
      : {}),
  },
  projects: [
    {
      name: "desktop",
      use: {
        ...devices["Desktop Chrome"],
        viewport: { width: 1440, height: 900 },
      },
    },
    { name: "mobile", use: { ...devices["Pixel 7"] } },
  ],
  webServer: {
    command: `pnpm start -p ${E2E_PORT}`,
    url: `${E2E_BASE_URL}/sign-in`,
    reuseExistingServer: false,
    timeout: 60_000,
    env: E2E_ENV,
  },
});
