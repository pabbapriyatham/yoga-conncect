import { test, expect } from '@playwright/test';
import { setupMockRoutes, mockInstructorsList } from './helpers/mockApi';

test.describe('Task 2 & 3: Marketplace Discovery and Filtering', () => {
  test.beforeEach(async ({ page }) => {
    await setupMockRoutes(page);
  });

  test('TC-MKT-01: Navigate to marketplace and load published instructors', async ({ page }) => {
    await page.goto('/');
    await page.click('header nav button:has-text("Find instructors")');

    await expect(page.locator('.market-head h1')).toHaveText('Find your instructor.');
    const cards = page.locator('.market-grid .teacher');
    await expect(cards).toHaveCount(2);

    await expect(cards.first().locator('h3')).toHaveText('Aarav Sharma');
    await expect(cards.first().locator('.teacher-info strong')).toContainText('₹1500');
    await expect(cards.first().locator('.verified')).toBeVisible();

    await expect(cards.nth(1).locator('h3')).toHaveText('Priya Patel');
    await expect(cards.nth(1).locator('.teacher-info strong')).toContainText('₹1200');
  });

  test('TC-MKT-02: Search by keyword triggers parameterized API query', async ({ page }) => {
    let capturedQuery = '';
    await page.route('**/api/instructors?*', route => {
      capturedQuery = route.request().url();
      return route.fulfill({ json: mockInstructorsList });
    });

    await page.goto('/');
    await page.click('header nav button:has-text("Find instructors")');

    await page.fill('.filterbar input[aria-label="Search instructors"]', 'Vinyasa');
    await page.click('.filterbar button.search-btn');

    expect(capturedQuery).toContain('search=Vinyasa');
  });

  test('TC-MKT-03: Filter by City triggers city query parameter', async ({ page }) => {
    let capturedQuery = '';
    await page.route('**/api/instructors?*', route => {
      capturedQuery = route.request().url();
      return route.fulfill({ json: mockInstructorsList });
    });

    await page.goto('/');
    await page.click('header nav button:has-text("Find instructors")');

    await page.fill('.filterbar input[aria-label="Filter by city"]', 'Mumbai');
    await page.click('.filterbar button.search-btn');

    expect(capturedQuery).toContain('city=Mumbai');
  });

  test('TC-MKT-04: Dropdown filters populate from live catalog options', async ({ page }) => {
    await page.goto('/');
    await page.click('header nav button:has-text("Find instructors")');

    const styleSelect = page.locator('.filterbar label:has-text("Yoga style") select');
    await expect(styleSelect.locator('option')).toContainText(['All styles', 'Hatha Yoga', 'Vinyasa Yoga', 'Ashtanga Yoga', 'Yin Yoga']);

    const serviceSelect = page.locator('.filterbar label:has-text("Service") select');
    await expect(serviceSelect.locator('option')).toContainText(['All services', '1-on-1 Private Session', 'Group Practice', 'Therapeutic Yoga']);

    const languageSelect = page.locator('.filterbar label:has-text("Language") select');
    await expect(languageSelect.locator('option')).toContainText(['All languages', 'English', 'Hindi', 'Sanskrit']);
  });

  test('TC-MKT-05: Empty state renders when no instructors match', async ({ page }) => {
    await page.route('**/api/instructors?*', route => route.fulfill({
      json: { success: true, data: [], pagination: { page: 1, limit: 12, total: 0, total_pages: 0 } }
    }));

    await page.goto('/');
    await page.click('header nav button:has-text("Find instructors")');

    const emptyBox = page.locator('.market .empty');
    await expect(emptyBox).toBeVisible();
    await expect(emptyBox.locator('h3')).toHaveText('No published instructors found');
    await expect(emptyBox.locator('p')).toHaveText('Try another location or search term.');
  });

  test('TC-MKT-06: Error state renders with retry option when API fails', async ({ page }) => {
    await page.route('**/api/instructors?*', route => route.fulfill({
      status: 500,
      json: { message: 'Database connection failed' }
    }));

    await page.goto('/');
    await page.click('header nav button:has-text("Find instructors")');

    const errorBox = page.locator('.market .empty[role="alert"]');
    await expect(errorBox).toBeVisible();
    await expect(errorBox.locator('h3')).toHaveText('We couldn’t load the marketplace');
    await expect(errorBox.locator('button.outline-btn')).toHaveText('Try again');
  });

  test('TC-MKT-07: Unauthenticated favorite button click opens login modal', async ({ page }) => {
    await page.goto('/');
    await page.click('header nav button:has-text("Find instructors")');

    const firstHeart = page.locator('.market-grid .teacher .heart').first();
    await firstHeart.click();

    // Must open auth modal
    await expect(page.locator('.auth-modal')).toBeVisible();
    await expect(page.locator('#auth-title')).toHaveText('Log in to Yogasphere');
  });
});
