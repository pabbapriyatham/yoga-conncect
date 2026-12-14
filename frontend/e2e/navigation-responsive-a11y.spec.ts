import { test, expect } from '@playwright/test';
import { setupMockRoutes, mockAdminSession } from './helpers/mockApi';

test.describe('Task 7: Regression Testing Codex Milestones', () => {
  test.beforeEach(async ({ page }) => {
    await setupMockRoutes(page);
  });

  test('TC-NAV-01: Admin portal renders Platform Control console with management tabs', async ({ page }) => {
    await page.addInitScript((session) => {
      sessionStorage.setItem('yogasphere_session', JSON.stringify(session));
    }, mockAdminSession);
    await setupMockRoutes(page, { role: 'ADMIN' });
    await page.route('**/api/admin/instructors?*', route => route.fulfill({ json: { data: [] } }));
    await page.route('**/api/admin/users?*', route => route.fulfill({ json: { data: [] } }));
    await page.route('**/api/admin/bookings?*', route => route.fulfill({ json: { data: [] } }));
    await page.route('**/api/admin/payments?*', route => route.fulfill({ json: { data: [] } }));
    await page.route('**/api/admin/reviews?*', route => route.fulfill({ json: { data: [] } }));
    await page.route('**/api/admin/certificates?*', route => route.fulfill({ json: { data: [] } }));

    await page.goto('/');
    await page.click('.nav-actions button:has-text("Yogasphere Super Admin")');

    await expect(page.locator('.portal-heading h1')).toHaveText('Platform control');
    const tabs = page.locator('.portal-tabs button');
    await expect(tabs).toHaveCount(7);
    await expect(tabs.nth(0)).toContainText('Overview');
    await expect(tabs.nth(1)).toContainText('Instructors');
    await expect(tabs.nth(2)).toContainText('Certificates');
  });

  test('TC-NAV-02: Mobile drawer menu now exposes authentication and account controls', async ({ page }) => {
    await page.setViewportSize({ width: 375, height: 667 });
    await page.goto('/');

    const menuBtn = page.locator('button.menu-btn');
    await expect(menuBtn).toBeVisible();

    // Open mobile menu
    await menuBtn.click();
    const navMenu = page.locator('nav.open');
    await expect(navMenu).toBeVisible();

    // VERIFICATION: Check that mobile menu now mounts .nav-mobile-actions containing Log in and Get started
    const mobileActions = page.locator('.nav-mobile-actions');
    await expect(mobileActions).toBeVisible();
    await expect(mobileActions.locator('button:has-text("Log in")')).toBeVisible();
    await expect(mobileActions.locator('button:has-text("Get started")')).toBeVisible();
  });

  test('TC-A11Y-01: Instructor card uses separate accessible button targets (no nesting)', async ({ page }) => {
    await page.goto('/');
    await page.click('header nav button:has-text("Find instructors")');

    // The teacher card article is no longer a role="button"
    const card = page.locator('.market-grid .teacher').first();
    const cardRole = await card.getAttribute('role');
    expect(cardRole).toBeNull(); // No invalid role="button" on the container

    // Instead, card content is inside button.teacher-open
    const openBtn = card.locator('button.teacher-open');
    await expect(openBtn).toBeVisible();

    // The heart button is a sibling, not nested inside another button
    const heartBtn = card.locator('button.heart');
    await expect(heartBtn).toBeVisible();
  });

  test('TC-A11Y-03: Modal keyboard escape listener now dismisses dialog', async ({ page }) => {
    await page.goto('/');
    await page.click('button:has-text("Log in")');

    const modal = page.locator('.auth-modal');
    await expect(modal).toBeVisible();

    // Press Escape
    await page.keyboard.press('Escape');

    // VERIFICATION: Modal is now dismissed cleanly!
    await expect(modal).not.toBeVisible();
  });
});
