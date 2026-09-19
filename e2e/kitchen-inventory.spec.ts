import { test, expect, type Page } from '@playwright/test';

/**
 * Kitchen inventory smoke test.
 *
 * Signs in through the real login form as a Kitchen account and walks the four
 * kitchen inventory pages, asserting the two rules that make this feature safe:
 *   - the pages render (the role is not bounced to /unauthorized), and
 *   - ingredient costs never reach the kitchen.
 *
 * Prerequisites — the test skips itself (with a clear message) when the
 * credentials are missing:
 *   - the Django API running, reachable by the frontend
 *   - the frontend running at E2E_BASE_URL (default http://localhost:3000)
 *   - a Kitchen account: E2E_KITCHEN_EMAIL / E2E_KITCHEN_PASSWORD
 *
 * Run with:
 *   E2E_KITCHEN_EMAIL=kitchen@example.com E2E_KITCHEN_PASSWORD=... npm run test:e2e
 */

const EMAIL = process.env.E2E_KITCHEN_EMAIL;
const PASSWORD = process.env.E2E_KITCHEN_PASSWORD;

/** The four pages the kitchen role owns: route, sidebar label, page heading. */
const KITCHEN_PAGES: { path: string; label: string; heading: string | RegExp }[] = [
  { path: '/kitchen/inventory/stock', label: 'Stock & Ledger', heading: /stock & ledger/i },
  { path: '/kitchen/inventory/wastage', label: 'Wastage', heading: 'Wastage' },
  { path: '/kitchen/inventory/stock-counts', label: 'Stock Counts', heading: 'Stock Counts' },
  { path: '/kitchen/inventory/recipes', label: 'Recipes', heading: 'Recipes' },
];

async function loginAsKitchen(page: Page): Promise<void> {
  await page.goto('/login');

  // The form renders behind a short skeleton; Playwright's fill auto-waits.
  await page.locator('#login-email').fill(EMAIL as string);
  await page.locator('#login-password').fill(PASSWORD as string);
  await page.getByRole('button', { name: /login/i }).click();

  // The form does a full-page redirect to the role's own workspace.
  await page.waitForURL(/\/kitchen(\/|$)/, { timeout: 30_000 });
  await expect(page.getByRole('heading', { name: 'Kitchen Display' })).toBeVisible();
}

test.describe('kitchen inventory', () => {
  test.skip(
    !EMAIL || !PASSWORD,
    'Set E2E_KITCHEN_EMAIL and E2E_KITCHEN_PASSWORD to run the kitchen inventory smoke test.',
  );

  test.beforeEach(async ({ page }) => {
    await loginAsKitchen(page);
  });

  test('the sidebar exposes all four inventory pages', async ({ page }) => {
    const nav = page.getByRole('navigation');
    for (const { label } of KITCHEN_PAGES) {
      await expect(nav.getByRole('link', { name: label })).toBeVisible();
    }
  });

  for (const { path, heading } of KITCHEN_PAGES) {
    test(`${path} renders without a permission bounce`, async ({ page }) => {
      await page.goto(path);
      // The kitchen route, not a redirect to the admin panel or /unauthorized.
      await expect(page).toHaveURL(new RegExp(`${path.replace(/\//g, '\\/')}$`));
      await expect(page).not.toHaveURL(/unauthorized/);
      await expect(page.getByRole('heading', { name: heading })).toBeVisible();
    });
  }

  test('stock & ledger is cost-free for the kitchen', async ({ page }) => {
    await page.goto('/kitchen/inventory/stock');
    await expect(page.getByRole('heading', { name: /stock & ledger/i })).toBeVisible();

    // The KPI card, table column and ledger columns all carry costs elsewhere;
    // for the kitchen the server strips the fields and the UI hides the columns.
    await expect(page.getByText('Stock value')).toHaveCount(0);
    await expect(page.getByRole('columnheader', { name: 'Avg Cost' })).toHaveCount(0);
    await expect(page.getByRole('columnheader', { name: 'Value' })).toHaveCount(0);
  });

  test('recipes are read-only', async ({ page }) => {
    await page.goto('/kitchen/inventory/recipes');
    await expect(page.getByRole('heading', { name: 'Recipes' })).toBeVisible();
    await expect(page.getByRole('button', { name: /add recipe/i })).toHaveCount(0);
  });

  test('the category filter loads instead of 403-ing', async ({ page }) => {
    // The stock screen fetches category names to populate its filter. The role
    // used to be denied, so the dropdown came up empty and every load logged a
    // failed request; it now has read-only access to the names.
    const denied: string[] = [];
    page.on('response', (response) => {
      if (response.status() === 403 && response.url().includes('/inventory/categories/')) {
        denied.push(response.url());
      }
    });

    await page.goto('/kitchen/inventory/stock');
    await expect(page.getByRole('heading', { name: /stock & ledger/i })).toBeVisible();
    await page.waitForTimeout(1500);

    expect(denied, 'the kitchen must be able to read category names').toEqual([]);
  });

  for (const { path, label } of KITCHEN_PAGES) {
    test(`${path} highlights only its own sidebar entry`, async ({ page }) => {
      // `/kitchen` is a prefix of `/kitchen/inventory/*`, so a plain
      // startsWith test lit up the board link *and* the page link together.
      await page.goto(path);
      const current = page.getByRole('navigation').locator('a[aria-current="page"]');
      await expect(current).toHaveCount(1);
      await expect(current).toHaveText(new RegExp(label, 'i'));
    });
  }

  test('inventory pages do not poll the printer', async ({ page }) => {
    // The browser print queue polls the outbox every 4 seconds. These screens
    // never print a ticket, so they must not mount it (and the header status
    // chip stays off too) — otherwise every open tab hammers the API.
    const calls: string[] = [];
    page.on('request', (request) => {
      const url = request.url();
      if (url.includes('/printing/jobs/outbox/') || url.includes('/printing/status/')) {
        calls.push(url);
      }
    });

    await page.goto('/kitchen/inventory/stock');
    await expect(page.getByRole('heading', { name: /stock & ledger/i })).toBeVisible();
    // Past one full outbox cycle (4s), so a regression would have fired by now.
    await page.waitForTimeout(5000);

    expect(calls, 'a read-only screen must not poll the printer').toEqual([]);
  });
});
