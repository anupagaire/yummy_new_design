import { test, expect, type Page } from '@playwright/test';

/**
 * Waiter glance — the kitchen-call banner renders a *restored* call on mount.
 *
 * The call is persisted in localStorage (`lib/waiterGlanceAlert.ts`); this drives
 * the real page and asserts the mount effect brings the banner back, and that a
 * stale one is not resurrected.
 *
 * Hermetic on purpose — no API and no credentials:
 *   - the edge middleware's `access_token` / `role` cookies are set directly
 *   - AuthContext restores its session from the cached `currentUser` in
 *     localStorage (its `/user/me/` fetch is allowed to fail; a network error
 *     does not log the user out)
 *   - the shared SSE stream is stubbed, because the API is not running
 *
 * Prerequisite: the frontend, started by Playwright's `webServer`
 * (see playwright.config.ts) or already running at E2E_BASE_URL.
 */

const STORAGE_KEY = 'yn-waiter-glance-alert';
const ALERT_TTL_MS = 15 * 60 * 1000;
const BASE_URL = process.env.E2E_BASE_URL ?? 'http://localhost:3000';

/** The cookies the edge middleware reads before it lets a waiter reach /waiter. */
async function seedWaiterSession(page: Page): Promise<void> {
  await page.context().addCookies([
    { name: 'access_token', value: 'e2e-access-token', url: BASE_URL },
    { name: 'role', value: 'waiter', url: BASE_URL },
  ]);
}

/**
 * Seed the persisted call, the cached session and the SSE stub before any app
 * script runs, so the mount effect has something to restore.
 */
async function seedStoredCall(page: Page, message: string, at: number): Promise<void> {
  await page.addInitScript(
    ({ key, alert }) => {
      try {
        window.localStorage.setItem('access_token', 'e2e-access-token');
        // The cached profile AuthContext rebuilds the session from on load.
        window.localStorage.setItem(
          'currentUser',
          JSON.stringify({
            id: 7,
            name: 'E2E Waiter',
            email: 'waiter@e2e.local',
            role: 'waiter',
            roles: [],
          }),
        );
        window.localStorage.setItem(key, JSON.stringify(alert));
      } catch {
        /* storage unavailable — the test then fails on the missing banner */
      }

      // The shared realtime stream is not what is under test, and its endpoint is
      // not running; a no-op stub stops the provider opening (and retrying) one.
      class StubEventSource {
        readyState = 0;
        onopen: unknown = null;
        onmessage: unknown = null;
        onerror: unknown = null;
        constructor(public url: string) {}
        addEventListener() {}
        removeEventListener() {}
        close() {}
      }
      (window as unknown as { EventSource: unknown }).EventSource = StubEventSource;
    },
    { key: STORAGE_KEY, alert: { key: 'order:7', message, orderId: 7, at } },
  );
}

test.describe('waiter glance kitchen-call banner', () => {
  test('renders a persisted call again on mount', async ({ page }) => {
    await seedWaiterSession(page);
    await seedStoredCall(page, 'E2E restored kitchen call', Date.now());

    await page.goto('/waiter/glance');

    const banner = page.getByRole('alert').filter({ hasText: 'E2E restored kitchen call' });
    await expect(banner).toBeVisible();
    // A call raised moments ago reads as such.
    await expect(banner).toContainText('called just now');
    // The restored call carries its order, so the jump-to control is offered.
    await expect(banner.getByRole('button', { name: /show order #7/i })).toBeVisible();
    await expect(banner.getByRole('button', { name: /dismiss kitchen call/i })).toBeVisible();
  });

  test('shows how long ago a restored call arrived', async ({ page }) => {
    await seedWaiterSession(page);
    // Seeded three minutes back — still inside the TTL, so it must be restored
    // *and* aged, not reset to "just now".
    await seedStoredCall(page, 'E2E aged kitchen call', Date.now() - 3 * 60 * 1000);

    await page.goto('/waiter/glance');

    const banner = page.getByRole('alert').filter({ hasText: 'E2E aged kitchen call' });
    await expect(banner).toBeVisible();
    await expect(banner).toContainText('called 3m ago');
  });

  test('does not resurrect a call that has gone stale', async ({ page }) => {
    await seedWaiterSession(page);
    await seedStoredCall(
      page,
      'E2E stale kitchen call',
      Date.now() - (ALERT_TTL_MS + 60_000),
    );

    await page.goto('/waiter/glance');
    // The view mounted (its own header), then give the mount effect more than its
    // share of time before checking that nothing came back.
    await expect(page.getByText('Glance', { exact: true })).toBeVisible();
    await page.waitForTimeout(1500);

    await expect(page.getByText('E2E stale kitchen call')).toHaveCount(0);
  });

  test('dismissing the banner clears the stored call', async ({ page }) => {
    await seedWaiterSession(page);
    await seedStoredCall(page, 'E2E dismissable kitchen call', Date.now());

    await page.goto('/waiter/glance');

    const banner = page.getByRole('alert').filter({ hasText: 'E2E dismissable kitchen call' });
    await expect(banner).toBeVisible();

    await banner.getByRole('button', { name: /dismiss kitchen call/i }).click();
    await expect(banner).toHaveCount(0);

    const stored = await page.evaluate((key) => window.localStorage.getItem(key), STORAGE_KEY);
    expect(stored).toBeNull();
  });
});
