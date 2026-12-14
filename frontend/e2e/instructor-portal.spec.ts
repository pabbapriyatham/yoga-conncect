import { test, expect } from '@playwright/test';
import { setupMockRoutes, mockInstructorSession } from './helpers/mockApi';

test.describe('Task 2 & 3: Instructor Portal User Journey', () => {
  test.beforeEach(async ({ page }) => {
    await page.addInitScript((session) => {
      sessionStorage.setItem('yogasphere_session', JSON.stringify(session));
    }, mockInstructorSession);
    await setupMockRoutes(page, { role: 'INSTRUCTOR' });
  });

  test('TC-INST-01: Instructor overview shows profile status and pending booking requests', async ({ page }) => {
    await page.goto('/');
    await page.click('.nav-actions button:has-text("Aarav Sharma")');

    await expect(page.locator('.portal-heading h1')).toContainText('Welcome, Aarav Sharma');
    await expect(page.locator('.portal-heading p')).toContainText('95% profile completion · PUBLISHED');

    const cards = page.locator('.portal-cards article');
    await expect(cards).toHaveCount(3);
    await expect(cards.first().locator('b')).toHaveText('PUBLISHED');
    await expect(cards.nth(1).locator('b')).toHaveText('1'); // 1 PENDING booking
  });

  test('TC-INST-02: Instructor accepts pending booking request', async ({ page }) => {
    let acceptCalled = false;
    await page.route('**/api/bookings/book-002/accept', route => {
      acceptCalled = true;
      return route.fulfill({ json: { success: true, message: 'Booking accepted' } });
    });

    await page.goto('/');
    await page.click('.nav-actions button:has-text("Aarav Sharma")');
    await page.click('.portal-tabs button:has-text("Bookings")');

    const pendingRow = page.locator('.booking-row:has-text("Evening Breathwork")');
    await expect(pendingRow).toBeVisible();

    await pendingRow.locator('button.dark-btn:has-text("Accept")').click();
    await expect(page.locator('.portal-message.notice')).toContainText('Booking accepted');
    expect(acceptCalled).toBe(true);
  });

  test('TC-INST-03: Instructor saves weekly availability windows', async ({ page }) => {
    let savedSlots: any = null;
    await page.route('**/api/instructors/me/availability', route => {
      if (route.request().method() === 'PUT') {
        savedSlots = route.request().postDataJSON();
        return route.fulfill({ json: { success: true, message: 'Weekly availability saved' } });
      }
      return route.fulfill({ json: { data: [{ day_of_week: 1, start_time: '07:00', end_time: '11:00', is_available: true }] } });
    });

    await page.goto('/');
    await page.click('.nav-actions button:has-text("Aarav Sharma")');
    await page.click('.portal-tabs button:has-text("Availability")');

    await expect(page.locator('.availability-row')).toBeVisible();
    await page.click('button.dark-btn:has-text("Save availability")');

    await expect(page.locator('.portal-message.notice')).toContainText('Weekly availability saved');
    expect(savedSlots.slots.length).toBeGreaterThan(0);
  });

  test('TC-INST-04: Instructor payouts tab loads earnings records', async ({ page }) => {
    await page.goto('/');
    await page.click('.nav-actions button:has-text("Aarav Sharma")');
    await page.click('.portal-tabs button:has-text("Payouts")');

    const payoutRow = page.locator('.payment-row');
    await expect(payoutRow).toBeVisible();
    await expect(payoutRow.locator('b')).toHaveText('INV-2026-001');
    await expect(payoutRow.locator('strong')).toHaveText('1350 INR');
  });
});
