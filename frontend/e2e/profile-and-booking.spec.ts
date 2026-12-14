import { test, expect } from '@playwright/test';
import { setupMockRoutes, mockStudentSession } from './helpers/mockApi';

test.describe('Task 2 & 3: Instructor Profile and Booking Journey', () => {
  test.beforeEach(async ({ page }) => {
    await setupMockRoutes(page);
  });

  test('TC-PROF-01: Clicking instructor card opens detailed profile modal', async ({ page }) => {
    await page.goto('/');
    await page.click('header nav button:has-text("Find instructors")');

    await page.click('.market-grid .teacher:first-child');

    const modal = page.locator('.profile-modal');
    await expect(modal).toBeVisible();
    await expect(modal.locator('#profile-title')).toHaveText('Aarav Sharma');
    await expect(modal.locator('.location')).toContainText('Bengaluru, Karnataka, India');
    await expect(modal.locator('.profile-meta')).toContainText('HYBRID');
    await expect(modal.locator('.profile-meta')).toContainText('Asia/Kolkata');
    await expect(modal.locator('.profile-book b')).toContainText('₹1500');

    // Sections
    await expect(modal.locator('.detail-section:has-text("Yoga styles") p')).toHaveText('Hatha Yoga · Vinyasa Yoga');
    await expect(modal.locator('.detail-section:has-text("Services") p')).toHaveText('1-on-1 Private Session · Group Practice');
    await expect(modal.locator('.detail-section:has-text("Languages") p')).toHaveText('English · Hindi');
    await expect(modal.locator('.detail-section:has-text("Approved certifications") li')).toContainText('500-Hour Advanced Teacher Training');
  });

  test('TC-PROF-02: Profile modal close button dismisses dialog', async ({ page }) => {
    await page.goto('/');
    await page.click('header nav button:has-text("Find instructors")');
    await page.click('.market-grid .teacher:first-child');

    const modal = page.locator('.profile-modal');
    await expect(modal).toBeVisible();

    await modal.locator('button.close').click();
    await expect(modal).not.toBeVisible();
  });

  test('TC-BOOK-01: Requesting session as unauthenticated user redirects to login', async ({ page }) => {
    await page.goto('/');
    await page.click('header nav button:has-text("Find instructors")');
    await page.click('.market-grid .teacher:first-child');

    await page.click('.profile-book button:has-text("Request a session")');

    // Profile closes and auth opens
    await expect(page.locator('.profile-modal')).not.toBeVisible();
    await expect(page.locator('.auth-modal')).toBeVisible();
    await expect(page.locator('#auth-title')).toHaveText('Log in to Yogasphere');
  });

  test('TC-BOOK-02: Student creates booking request successfully', async ({ page }) => {
    // Set student session
    await page.addInitScript((session) => {
      sessionStorage.setItem('yogasphere_session', JSON.stringify(session));
    }, mockStudentSession);
    await setupMockRoutes(page, { role: 'CLIENT' });

    await page.route('**/api/bookings', route => {
      const postData = route.request().postDataJSON();
      expect(postData.instructor_id).toBe('inst-1111-1111-1111-111111111111');
      return route.fulfill({
        json: {
          success: true,
          message: 'Booking request sent',
          data: {
            id: 'book-new-999',
            session_title: '1-on-1 Session with Aarav Sharma',
            session_date: '2026-11-28T00:00:00.000Z',
            start_time: '09:00:00',
            session_status: 'PENDING',
            session_fee: 1500
          }
        }
      });
    });

    await page.goto('/');
    await page.click('header nav button:has-text("Find instructors")');
    await page.click('.market-grid .teacher:first-child');
    await page.click('.profile-book button:has-text("Request a session")');

    const bookingModal = page.locator('.booking-modal');
    await expect(bookingModal).toBeVisible();
    await expect(bookingModal.locator('#booking-title')).toHaveText('Book with Aarav Sharma');

    // Fill form
    await bookingModal.locator('input[name="session_date"]').fill('2026-11-28');
    await bookingModal.locator('input[name="start_time"]').fill('09:00');
    await bookingModal.locator('textarea[name="notes"]').fill('First trial session for posture alignment');
    await bookingModal.locator('button.dark-btn:has-text("Send booking request")').click();

    // Verify success result card
    await expect(bookingModal.locator('#booking-title')).toHaveText('Booking request sent');
    await expect(bookingModal.locator('.booking-result')).toContainText('1-on-1 Session with Aarav Sharma');
    await expect(bookingModal.locator('.booking-result')).toContainText('Server calculated fee: 1500 INR');
  });
});
