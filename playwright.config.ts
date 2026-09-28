import { defineConfig, devices } from '@playwright/test';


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
  // Start (or reuse) the frontend so specs that drive the real pages have
  // something to talk to. `reuseExistingServer` keeps a developer's own
  // `npm run dev` in place instead of fighting it for the port.
  webServer: {
    command: 'npm run dev',
    // Poll on 127.0.0.1: `localhost` can resolve to ::1 first, while the dev
    // server binds IPv4 — the readiness check then never sees a 2xx.
    url: new URL('/robots.txt', baseURL.replace('localhost', '127.0.0.1')).toString(),
    reuseExistingServer: !process.env.CI,
    // The dev server compiles on demand; first request is slow on a network or
    // spinning-disk checkout.
    timeout: 240_000,
  },
});
