import { test, expect } from '@playwright/test';
import { setupMockRoutes, mockStudentSession } from './helpers/mockApi';

test.describe('Task 2 & 3: Student Portal User Journey', () => {
  test.beforeEach(async ({ page }) => {
    await page.addInitScript((session) => {
      sessionStorage.setItem('yogasphere_session', JSON.stringify(session));
    }, mockStudentSession);
    await setupMockRoutes(page, { role: 'CLIENT' });
  });

  test('TC-STU-01: Overview tab displays summary metrics and upcoming bookings', async ({ page }) => {
    await page.goto('/');
    await page.click('.nav-actions button:has-text("Sunita Mehra")');

    await expect(page.locator('.portal-heading h1')).toContainText('Welcome, Sunita Mehra');
    const cards = page.locator('.portal-cards article');
    await expect(cards).toHaveCount(3);
    await expect(cards.first()).toContainText('Upcoming bookings');
    await expect(cards.first().locator('b')).toHaveText('2'); // 2 bookings

    await expect(cards.nth(1)).toContainText('Saved teachers');
    await expect(cards.nth(1).locator('b')).toHaveText('1');

    await expect(cards.nth(2)).toContainText('Unread notifications');
    await expect(cards.nth(2).locator('b')).toHaveText('1');
  });

  test('TC-STU-02: Bookings tab displays list and supports cancellation action', async ({ page }) => {
    let cancelCalled = false;
    await page.route('**/api/bookings/book-001/cancel', route => {
      cancelCalled = true;
      return route.fulfill({ json: { success: true, message: 'Booking cancelled' } });
    });

    await page.goto('/');
    await page.click('.nav-actions button:has-text("Sunita Mehra")');
    await page.click('.portal-tabs button:has-text("Bookings")');

    const bookingRows = page.locator('.booking-row');
    await expect(bookingRows).toHaveCount(2);

    page.on('dialog', dialog => dialog.accept());
    await bookingRows.first().locator('button:has-text("Cancel")').click();

    await expect(page.locator('.portal-message.notice')).toContainText('Booking cancelled');
    expect(cancelCalled).toBe(true);
  });

  test('TC-STU-03: Saved instructors tab displays favorites and allows removal', async ({ page }) => {
    let removeCalled = false;
    await page.route('**/api/favorites/inst-2222-2222-2222-222222222222', route => {
      removeCalled = true;
      return route.fulfill({ json: { success: true, message: 'Removed' } });
    });

    await page.goto('/');
    await page.click('.nav-actions button:has-text("Sunita Mehra")');
    await page.click('.portal-tabs button:has-text("Saved instructors")');

    const favRows = page.locator('.saved-list article');
    await expect(favRows).toHaveCount(1);
    await expect(favRows.first().locator('b')).toHaveText('Priya Patel');

    await favRows.first().locator('button:has-text("Remove")').click();
    await expect(page.locator('.saved-list article')).toHaveCount(0);
    expect(removeCalled).toBe(true);
  });

  test('TC-STU-04: Notifications tab displays unread items and marks them read', async ({ page }) => {
    let markReadCalled = false;
    await page.route('**/api/notifications/notif-001/read', route => {
      markReadCalled = true;
      return route.fulfill({ json: { success: true, message: 'Read' } });
    });

    await page.goto('/');
    await page.click('.nav-actions button:has-text("Sunita Mehra")');
    await page.click('.portal-tabs button:has-text("Notifications")');

    const notifRow = page.locator('.notification-row.unread');
    await expect(notifRow).toBeVisible();
    await expect(notifRow.locator('b')).toHaveText('Booking Confirmed');

    await notifRow.locator('button:has-text("Mark read")').click();
    await expect(page.locator('.notification-row.unread')).toHaveCount(0);
    expect(markReadCalled).toBe(true);
  });

  test('TC-STU-05: Profile tab allows updating practitioner details', async ({ page }) => {
    let updatedPayload: any = null;
    await page.route('**/api/clients/me', route => {
      if (route.request().method() === 'PATCH') {
        updatedPayload = route.request().postDataJSON();
        return route.fulfill({
          json: {
            success: true,
            message: 'Profile updated',
            data: {
              users: { full_name: updatedPayload.full_name, email: 'sunita.student@example.com' },
              fitness_goals: updatedPayload.fitness_goals
            }
          }
        });
      }
      return route.fulfill({ json: { data: { users: { full_name: 'Sunita Mehra', email: 'sunita.student@example.com' } } } });
    });

    await page.goto('/');
    await page.click('.nav-actions button:has-text("Sunita Mehra")');
    await page.click('.portal-tabs button:has-text("Profile")');

    const nameInput = page.locator('.profile-form input[name="full_name"]');
    await nameInput.fill('Sunita M. Sharma');
    const goalsInput = page.locator('.profile-form textarea[name="fitness_goals"]');
    await goalsInput.fill('Increased hip mobility and spine decompression');

    await page.click('.profile-form button:has-text("Save profile")');
    await expect(page.locator('.portal-message.notice')).toContainText('Profile updated');
    expect(updatedPayload.full_name).toBe('Sunita M. Sharma');
  });
});
