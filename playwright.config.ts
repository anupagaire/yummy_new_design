import { defineConfig, devices } from '@playwright/test';

/**
 * Playwright config for the frontend smoke tests.
 *
 * Runs against a *running* app: start the Django API and the Next frontend
 * (`npm run dev`) first, then point `E2E_BASE_URL` at the frontend. We do not
 * auto-start either server here — the API is the thing that must already be up,
 * and silently booting only half the stack gives confusing failures.
 *
 * Browsers: the local **Chrome** is used via `channel: 'chrome'`, so
 * `npx playwright install` is not required.
 */
const baseURL = process.env.E2E_BASE_URL ?? 'http://localhost:3000';

export default defineConfig({
  testDir: './e2e',
  fullyParallel: false,
  forbidOnly: Boolean(process.env.CI),
  retries: process.env.CI ? 1 : 0,
  workers: 1,
  timeout: 60_000,
  expect: { timeout: 10_000 },
  reporter: process.env.CI ? [['github'], ['list']] : [['list']],
  use: {
    baseURL,
    channel: 'chrome',
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
  },
  projects: [{ name: 'chrome', use: { ...devices['Desktop Chrome'], channel: 'chrome' } }],
});
