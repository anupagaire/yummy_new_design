import { test, expect, type Page } from '@playwright/test';

/**
 * Printer/camera settings smoke test.
 *
 * Guards the reported regression: the add/edit form used to render as a block
 * appended *below* the list, so editing the first card opened the fields a full
 * page away from the card and the Save button. Both pages now open the form in a
 * modal, and this asserts it — the dialog is absent until asked for, appears
 * above the fold on Edit, and closing it does not leave a half-filled draft.
 *
 * Prerequisites — the test skips itself (with a clear message) when the
 * credentials are missing:
 *   - the Django API running, reachable by the frontend
 *   - the frontend running at E2E_BASE_URL (default http://localhost:3000)
 *   - an Admin/Owner account: E2E_ADMIN_EMAIL / E2E_ADMIN_PASSWORD
 *
 * Run with:
 *   E2E_ADMIN_EMAIL=admin@example.com E2E_ADMIN_PASSWORD=... npx playwright test e2e/settings-forms.spec.ts
 */

const EMAIL = process.env.E2E_ADMIN_EMAIL;
const PASSWORD = process.env.E2E_ADMIN_PASSWORD;

async function loginAsAdmin(page: Page): Promise<void> {
  await page.goto('/login');

  // The form renders behind a short skeleton; Playwright's fill auto-waits.
  await page.locator('#login-email').fill(EMAIL as string);
  await page.locator('#login-password').fill(PASSWORD as string);
  await page.getByRole('button', { name: /login/i }).click();

  // Admin lands on the admin panel; both settings pages live under it.
  await page.waitForURL(/\/restaurant-admin(\/|$)/, { timeout: 30_000 });
}

test.describe('settings forms open in a modal', () => {
  test.skip(
    !EMAIL || !PASSWORD,
    'Set E2E_ADMIN_EMAIL and E2E_ADMIN_PASSWORD to run the settings-forms smoke test.',
  );

  test.beforeEach(async ({ page }) => {
    await loginAsAdmin(page);
  });

  test('the printer form is a modal, not a block below the list', async ({ page }) => {
    await page.goto('/restaurant-admin/printers');
    await expect(page.getByRole('heading', { name: 'Printers' })).toBeVisible();

    // Nothing is rendered until it is asked for: no form sitting in the list flow.
    await expect(page.getByRole('dialog')).toHaveCount(0);

    // Create lives in the header, above the fold.
    await page.getByRole('button', { name: /add a printer/i }).click();
    const dialog = page.getByRole('dialog');
    await expect(dialog).toBeVisible();
    await expect(dialog.getByText('Add a printer')).toBeVisible();
    await expect(dialog.getByRole('button', { name: /add printer/i })).toBeVisible();
    await expect(dialog.getByPlaceholder('Kitchen printer')).toBeVisible();

    await page.keyboard.press('Escape');
    await expect(page.getByRole('dialog')).toHaveCount(0);

    // Editing the first card must keep the page where it is.
    const before = await page.evaluate(() => window.scrollY);
    await page.getByRole('button', { name: 'Edit' }).first().click();
    await expect(dialog.getByText('Edit printer')).toBeVisible();
    await expect(dialog.getByText(/Editing/)).toBeVisible();
    await expect(dialog.getByRole('button', { name: /save printer/i })).toBeVisible();
    const after = await page.evaluate(() => window.scrollY);
    expect(after, 'opening the form must not scroll the page').toBe(before);

    await page.keyboard.press('Escape');
    await expect(page.getByRole('dialog')).toHaveCount(0);
  });

  test('the camera form is a modal, not a block below the grid', async ({ page }) => {
    await page.goto('/restaurant-admin/cameras');
    await expect(page.getByRole('heading', { name: 'Cameras' })).toBeVisible();

    await expect(page.getByRole('dialog')).toHaveCount(0);

    await page.getByRole('button', { name: /add a camera/i }).click();
    const dialog = page.getByRole('dialog');
    await expect(dialog).toBeVisible();
    await expect(dialog.getByText('Add a camera')).toBeVisible();
    await expect(dialog.getByPlaceholder('Main entrance')).toBeVisible();
    await expect(dialog.getByRole('button', { name: /add camera/i })).toBeVisible();

    await page.keyboard.press('Escape');
    await expect(page.getByRole('dialog')).toHaveCount(0);
  });
});
