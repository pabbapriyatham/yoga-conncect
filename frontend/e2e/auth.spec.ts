import { test, expect } from '@playwright/test';
import { setupMockRoutes, mockStudentSession } from './helpers/mockApi';

test.describe('Task 2 & 3: Authentication and Session Journey', () => {
  test.beforeEach(async ({ page }) => {
    await setupMockRoutes(page);
  });

  test('TC-AUTH-01: Login dialog opens and renders expected fields', async ({ page }) => {
    await page.goto('/');
    await page.click('button:has-text("Log in")');

    const modal = page.locator('.auth-modal');
    await expect(modal).toBeVisible();
    await expect(modal.locator('#auth-title')).toHaveText('Log in to Yogasphere');
    await expect(modal.locator('input[type="email"]')).toBeVisible();
    await expect(modal.locator('input[type="password"]')).toBeVisible();
    await expect(modal.locator('button.dark-btn')).toHaveText('Log in');
  });

  test('TC-AUTH-02: Switching between Login and Register modes inside modal', async ({ page }) => {
    await page.goto('/');
    await page.click('button:has-text("Log in")');

    // Switch to register
    await page.click('.auth-switch button');
    await expect(page.locator('#auth-title')).toHaveText('Create your account');
    await expect(page.locator('input[autocomplete="name"]')).toBeVisible();
    await expect(page.locator('.role button:has-text("I want to practice")')).toHaveClass(/selected/);

    // Switch back to login
    await page.click('.auth-switch button');
    await expect(page.locator('#auth-title')).toHaveText('Log in to Yogasphere');
  });

  test('TC-AUTH-03: Student successful login establishes session and redirects to portal', async ({ page }) => {
    await page.route('**/api/auth/login', route => route.fulfill({
      json: {
        success: true,
        token: mockStudentSession.token,
        user: mockStudentSession.user
      }
    }));
    await page.route('**/api/auth/me', route => route.fulfill({
      json: { success: true, user: mockStudentSession.user }
    }));
    await page.route('**/api/bookings/me?*', route => route.fulfill({ json: { data: [] } }));
    await page.route('**/api/favorites', route => route.fulfill({ json: { data: [] } }));
    await page.route('**/api/notifications?*', route => route.fulfill({ json: { data: [], summary: { unread_count: 0 } } }));
    await page.route('**/api/clients/me', route => route.fulfill({ json: { data: { users: mockStudentSession.user } } }));

    await page.goto('/');
    await page.click('button:has-text("Log in")');
    await page.fill('.auth-modal input[type="email"]', 'sunita.student@example.com');
    await page.fill('.auth-modal input[type="password"]', 'CorrectPassword123!');
    await page.click('.auth-modal button.dark-btn');

    await expect(page.locator('.portal-shell h1')).toContainText('Welcome, Sunita Mehra');
    await expect(page.locator('.nav-actions button:has-text("Sunita Mehra")')).toBeVisible();
  });

  test('TC-AUTH-04: Student login with invalid credentials displays server error', async ({ page }) => {
    await page.route('**/api/auth/login', route => route.fulfill({
      status: 401,
      json: { message: 'Invalid email or password' }
    }));

    await page.goto('/');
    await page.click('button:has-text("Log in")');
    await page.fill('.auth-modal input[type="email"]', 'wrong@example.com');
    await page.fill('.auth-modal input[type="password"]', 'WrongPass123!');
    await page.click('.auth-modal button.dark-btn');

    const errorNotice = page.locator('.auth-modal .error');
    await expect(errorNotice).toBeVisible();
    await expect(errorNotice).toHaveText('Invalid email or password');
  });

  test('TC-AUTH-05: Instructor registration displays pending admin approval notice', async ({ page }) => {
    await page.route('**/api/auth/register', route => route.fulfill({
      json: {
        success: true,
        message: 'Registration successful. Instructor accounts require administrator approval before login.',
        token: null,
        user: { id: 'inst-new-1', email: 'yoga.new@example.com', role: 'INSTRUCTOR', account_status: 'PENDING' }
      }
    }));

    await page.goto('/');
    await page.click('button:has-text("Get started")');
    await page.click('.role button:has-text("I want to teach")');
    await page.fill('input[autocomplete="name"]', 'Deepak Varma');
    await page.fill('.auth-modal input[type="email"]', 'deepak@example.com');
    await page.fill('.auth-modal input[type="password"]', 'TeachYoga2026!');
    await page.click('.auth-modal button.dark-btn');

    // Modal closes and pending notice is shown on homepage
    await expect(page.locator('.auth-modal')).not.toBeVisible();
    const notice = page.locator('.notice');
    await expect(notice).toBeVisible();
    await expect(notice).toContainText('Your instructor application for Deepak Varma has been received');
    await expect(notice).toContainText('You can sign in after an administrator approves your account');
  });

  test('TC-AUTH-06: Logout clears session and returns user to home view', async ({ page }) => {
    // Inject session into sessionStorage
    await page.addInitScript((session) => {
      sessionStorage.setItem('yogasphere_session', JSON.stringify(session));
    }, mockStudentSession);

    await page.route('**/api/auth/me', route => route.fulfill({ json: { success: true, user: mockStudentSession.user } }));
    await page.route('**/api/bookings/me?*', route => route.fulfill({ json: { data: [] } }));
    await page.route('**/api/favorites', route => route.fulfill({ json: { data: [] } }));
    await page.route('**/api/notifications?*', route => route.fulfill({ json: { data: [], summary: { unread_count: 0 } } }));
    await page.route('**/api/clients/me', route => route.fulfill({ json: { data: { users: mockStudentSession.user } } }));

    await page.goto('/');
    await expect(page.locator('.nav-actions button:has-text("Log out")')).toBeVisible();

    await page.click('.nav-actions button:has-text("Log out")');
    await expect(page.locator('.nav-actions button:has-text("Log in")')).toBeVisible();
    await expect(page.locator('.hero h1')).toBeVisible();

    const storage = await page.evaluate(() => sessionStorage.getItem('yogasphere_session'));
    expect(storage).toBeNull();
  });
});
