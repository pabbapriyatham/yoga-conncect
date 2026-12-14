import { chromium } from '@playwright/test';
import * as path from 'path';
import * as fs from 'fs';
import {
  mockCatalogStyles,
  mockCatalogServices,
  mockCatalogLanguages,
  mockInstructorsList,
  mockInstructorDetail,
  mockStudentSession,
  mockInstructorSession,
  mockAdminSession,
  mockStudentBookings,
  mockStudentFavorites,
  mockStudentNotifications,
  mockStudentProfile
} from './helpers/mockApi';

const SCREENSHOT_DIR = path.resolve('..', 'qa-artifacts', 'screenshots');
if (!fs.existsSync(SCREENSHOT_DIR)) {
  fs.mkdirSync(SCREENSHOT_DIR, { recursive: true });
}

const VIEWPORTS = [
  { name: 'desktop', width: 1280, height: 800 },
  { name: 'tablet', width: 768, height: 1024 },
  { name: 'mobile', width: 375, height: 667 },
];

async function setupRoutes(page: any, sessionUser: any = null) {
  await page.route('**/api/catalog/yoga-styles', (r: any) => r.fulfill({ json: mockCatalogStyles }));
  await page.route('**/api/catalog/services', (r: any) => r.fulfill({ json: mockCatalogServices }));
  await page.route('**/api/catalog/languages', (r: any) => r.fulfill({ json: mockCatalogLanguages }));
  await page.route('**/api/instructors?*', (r: any) => r.fulfill({ json: mockInstructorsList }));
  await page.route('**/api/instructors/*', (r: any) => r.fulfill({ json: mockInstructorDetail }));

  if (sessionUser?.role === 'CLIENT') {
    await page.route('**/api/auth/me', (r: any) => r.fulfill({ json: { success: true, user: sessionUser } }));
    await page.route('**/api/bookings/me?*', (r: any) => r.fulfill({ json: mockStudentBookings }));
    await page.route('**/api/favorites', (r: any) => r.fulfill({ json: mockStudentFavorites }));
    await page.route('**/api/favorites/*', (r: any) => r.fulfill({ json: { success: true, message: 'Updated' } }));
    await page.route('**/api/notifications?*', (r: any) => r.fulfill({ json: mockStudentNotifications }));
    await page.route('**/api/clients/me', (r: any) => r.fulfill({ json: mockStudentProfile }));
    await page.route('**/api/payments/bookings/*', (r: any) => r.fulfill({ json: { success: true, data: { booking_id: 'book-001', session_title: 'Morning Vinyasa Flow', payment_status: 'PAID', session_fee: 1500, payments: [{ currency: 'INR' }] } } }));
  } else if (sessionUser?.role === 'INSTRUCTOR') {
    await page.route('**/api/auth/me', (r: any) => r.fulfill({ json: { success: true, user: sessionUser } }));
    await page.route('**/api/instructors/me', (r: any) => r.fulfill({ json: { success: true, data: { ...mockInstructorDetail.data, profile_status: 'PUBLISHED', profile_completion: 95 } } }));
    await page.route('**/api/instructors/me/availability', (r: any) => r.fulfill({ json: { success: true, data: mockInstructorDetail.data.availability } }));
    await page.route('**/api/instructors/me/blocked-dates', (r: any) => r.fulfill({ json: { success: true, data: [{ date: '2026-12-25', reason: 'Holiday' }] } }));
    await page.route('**/api/instructors/me/bookings?*', (r: any) => r.fulfill({ json: { success: true, data: mockStudentBookings.data } }));
    await page.route('**/api/instructors/me/certificates', (r: any) => r.fulfill({ json: { success: true, data: mockInstructorDetail.data.certificates } }));
    await page.route('**/api/instructors/me/gallery', (r: any) => r.fulfill({ json: { success: true, data: mockInstructorDetail.data.gallery } }));
    await page.route('**/api/instructors/me/specializations', (r: any) => r.fulfill({ json: { success: true, data: { yoga_styles: [1, 2], services: [10], conditions: [] } } }));
    await page.route('**/api/instructors/me/languages', (r: any) => r.fulfill({ json: { success: true, data: [{ id: 100, language_name: 'English' }] } }));
    await page.route('**/api/payments/instructor/payouts', (r: any) => r.fulfill({ json: { success: true, data: [{ id: 'payout-1', invoice_number: 'INV-2026-001', amount: 1350, currency: 'INR', transaction_status: 'SETTLED' }] } }));
    await page.route('**/api/notifications?*', (r: any) => r.fulfill({ json: mockStudentNotifications }));
  } else if (sessionUser?.role === 'ADMIN') {
    await page.route('**/api/auth/me', (r: any) => r.fulfill({ json: { success: true, user: sessionUser } }));
  } else {
    await page.route('**/api/auth/me', (r: any) => r.fulfill({ status: 401, json: { message: 'Unauthorized' } }));
  }
}

async function run() {
  console.log('Starting full browser inspection & screenshot capture...');
  const browser = await chromium.launch({ headless: true });
  const captured: string[] = [];

  for (const vp of VIEWPORTS) {
    console.log(`\n--- Capturing for viewport: ${vp.name} (${vp.width}x${vp.height}) ---`);
    const context = await browser.newContext({ viewport: { width: vp.width, height: vp.height } });
    const page = await context.newPage();

    // 1. Homepage
    await setupRoutes(page);
    await page.goto('http://localhost:5173/');
    await page.waitForSelector('.hero h1');
    const homeFile = path.join(SCREENSHOT_DIR, `01_homepage_${vp.name}.png`);
    await page.screenshot({ path: homeFile, fullPage: true });
    captured.push(homeFile);
    console.log(`✓ Captured Homepage (${vp.name})`);

    // Mobile/Tablet Menu if <= 900px
    if (vp.width <= 900) {
      await page.click('button.menu-btn');
      await page.waitForSelector('nav.open');
      const menuFile = path.join(SCREENSHOT_DIR, `01b_mobile_menu_open_${vp.name}.png`);
      await page.screenshot({ path: menuFile });
      captured.push(menuFile);
      console.log(`✓ Captured Open Navigation Menu showing missing auth links (${vp.name})`);
      await page.click('nav.open button:has-text("Find instructors")');
    } else {
      await page.click('header nav button:has-text("Find instructors")');
    }

    // 2. Marketplace / Instructor Discovery
    await page.waitForSelector('.market-head h1');
    await page.waitForSelector('.teacher');
    const mktFile = path.join(SCREENSHOT_DIR, `02_marketplace_discovery_${vp.name}.png`);
    await page.screenshot({ path: mktFile, fullPage: true });
    captured.push(mktFile);
    console.log(`✓ Captured Marketplace Discovery (${vp.name})`);

    // 3. Search and Filters applied
    await page.fill('.filterbar input[aria-label="Search instructors"]', 'Vinyasa');
    await page.selectOption('.filterbar label:has-text("Teaching mode") select', 'HYBRID');
    const filterFile = path.join(SCREENSHOT_DIR, `03_search_filters_${vp.name}.png`);
    await page.screenshot({ path: filterFile });
    captured.push(filterFile);
    console.log(`✓ Captured Search & Filters (${vp.name})`);

    // 4. Instructor Profile Modal
    await page.click('.market-grid .teacher:first-child');
    await page.waitForSelector('.profile-modal');
    const profFile = path.join(SCREENSHOT_DIR, `04_instructor_profile_${vp.name}.png`);
    await page.screenshot({ path: profFile });
    captured.push(profFile);
    console.log(`✓ Captured Instructor Profile Modal (${vp.name})`);

    await page.click('.profile-modal button.close');
    await page.waitForTimeout(200);

    // 5. Registration & Login Modals
    if (vp.width <= 900) {
      // Trigger login via favorite button
      await page.click('.market-grid .teacher:first-child .heart');
    } else {
      await page.click('button:has-text("Log in")');
    }
    await page.waitForSelector('.auth-modal');
    const loginFile = path.join(SCREENSHOT_DIR, `05_login_modal_${vp.name}.png`);
    await page.screenshot({ path: loginFile });
    captured.push(loginFile);
    console.log(`✓ Captured Login/Auth Modal (${vp.name})`);

    // Switch to Register
    await page.click('.auth-switch button');
    await page.waitForSelector('.role');
    const regFile = path.join(SCREENSHOT_DIR, `06_register_modal_${vp.name}.png`);
    await page.screenshot({ path: regFile });
    captured.push(regFile);
    console.log(`✓ Captured Register Modal (${vp.name})`);

    await page.click('.auth-modal button.close');
    await context.close();

    // 7. Student Dashboard / Portal
    const studentContext = await browser.newContext({ viewport: { width: vp.width, height: vp.height } });
    const studentPage = await studentContext.newPage();
    await studentPage.addInitScript((session) => {
      sessionStorage.setItem('yogasphere_session', JSON.stringify(session));
    }, mockStudentSession);
    await setupRoutes(studentPage, mockStudentSession.user);
    await studentPage.goto('http://localhost:5173/');

    if (vp.width <= 900) {
      await studentPage.evaluate(() => {
        const btn = document.querySelector('.nav-actions .text-btn') as HTMLButtonElement;
        if (btn) btn.click();
      });
    } else {
      await studentPage.click('.nav-actions button:has-text("Sunita Mehra")');
    }

    await studentPage.waitForSelector('.portal-shell');
    const stuOverviewFile = path.join(SCREENSHOT_DIR, `07_student_portal_overview_${vp.name}.png`);
    await studentPage.screenshot({ path: stuOverviewFile, fullPage: true });
    captured.push(stuOverviewFile);
    console.log(`✓ Captured Student Portal Overview (${vp.name})`);

    // Student Bookings Tab
    await studentPage.click('.portal-tabs button:has-text("Bookings")');
    await studentPage.waitForSelector('.booking-row');
    const stuBookingsFile = path.join(SCREENSHOT_DIR, `08_student_portal_bookings_${vp.name}.png`);
    await studentPage.screenshot({ path: stuBookingsFile, fullPage: true });
    captured.push(stuBookingsFile);
    console.log(`✓ Captured Student Bookings Tab (${vp.name})`);

    // Student Saved Teachers Tab
    await studentPage.click('.portal-tabs button:has-text("Saved instructors")');
    await studentPage.waitForSelector('.saved-list');
    const stuSavedFile = path.join(SCREENSHOT_DIR, `09_student_portal_saved_${vp.name}.png`);
    await studentPage.screenshot({ path: stuSavedFile, fullPage: true });
    captured.push(stuSavedFile);
    console.log(`✓ Captured Student Saved Instructors Tab (${vp.name})`);

    // Student Payments Tab
    await studentPage.click('.portal-tabs button:has-text("Payments")');
    await studentPage.waitForSelector('.payment-row');
    const stuPayFile = path.join(SCREENSHOT_DIR, `10_student_portal_payments_${vp.name}.png`);
    await studentPage.screenshot({ path: stuPayFile, fullPage: true });
    captured.push(stuPayFile);
    console.log(`✓ Captured Student Payments Tab (${vp.name})`);

    // Student Notifications Tab
    await studentPage.click('.portal-tabs button:has-text("Notifications")');
    await studentPage.waitForSelector('.notification-row');
    const stuNotifFile = path.join(SCREENSHOT_DIR, `11_student_portal_notifications_${vp.name}.png`);
    await studentPage.screenshot({ path: stuNotifFile, fullPage: true });
    captured.push(stuNotifFile);
    console.log(`✓ Captured Student Notifications Tab (${vp.name})`);

    // Student Profile Tab
    await studentPage.click('.portal-tabs button:has-text("Profile")');
    await studentPage.waitForSelector('.profile-form');
    const stuProfFile = path.join(SCREENSHOT_DIR, `12_student_portal_profile_${vp.name}.png`);
    await studentPage.screenshot({ path: stuProfFile, fullPage: true });
    captured.push(stuProfFile);
    console.log(`✓ Captured Student Profile Tab (${vp.name})`);

    // Booking Request Modal (from student session)
    if (vp.width <= 900) {
      await studentPage.click('button.menu-btn');
      await studentPage.click('nav.open button:has-text("Find instructors")');
    } else {
      await studentPage.click('header nav button:has-text("Find instructors")');
    }
    await studentPage.waitForSelector('.market-grid .teacher');
    await studentPage.click('.market-grid .teacher:first-child');
    await studentPage.waitForSelector('.profile-modal');
    await studentPage.click('.profile-book button:has-text("Request a session")');
    await studentPage.waitForSelector('.booking-modal');
    const bookModalFile = path.join(SCREENSHOT_DIR, `13_booking_request_modal_${vp.name}.png`);
    await studentPage.screenshot({ path: bookModalFile });
    captured.push(bookModalFile);
    console.log(`✓ Captured Booking Request Modal (${vp.name})`);

    await studentContext.close();

    // 8. Instructor Dashboard / Portal
    const instContext = await browser.newContext({ viewport: { width: vp.width, height: vp.height } });
    const instPage = await instContext.newPage();
    await instPage.addInitScript((session) => {
      sessionStorage.setItem('yogasphere_session', JSON.stringify(session));
    }, mockInstructorSession);
    await setupRoutes(instPage, mockInstructorSession.user);
    await instPage.goto('http://localhost:5173/');
    await instPage.evaluate(() => {
      const btn = document.querySelector('.nav-actions .text-btn') as HTMLButtonElement;
      if (btn) btn.click();
    });
    await instPage.waitForSelector('.portal-shell');
    const instOverviewFile = path.join(SCREENSHOT_DIR, `14_instructor_portal_overview_${vp.name}.png`);
    await instPage.screenshot({ path: instOverviewFile, fullPage: true });
    captured.push(instOverviewFile);
    console.log(`✓ Captured Instructor Portal Overview (${vp.name})`);

    // Instructor Profile Settings Tab
    await instPage.click('.portal-tabs button:has-text("Professional profile")');
    await instPage.waitForSelector('.profile-form');
    const instProfFile = path.join(SCREENSHOT_DIR, `15_instructor_portal_profile_${vp.name}.png`);
    await instPage.screenshot({ path: instProfFile, fullPage: true });
    captured.push(instProfFile);
    console.log(`✓ Captured Instructor Profile Settings (${vp.name})`);

    // Instructor Availability Tab
    await instPage.click('.portal-tabs button:has-text("Availability")');
    await instPage.waitForSelector('.availability-row');
    const instAvailFile = path.join(SCREENSHOT_DIR, `16_instructor_portal_availability_${vp.name}.png`);
    await instPage.screenshot({ path: instAvailFile, fullPage: true });
    captured.push(instAvailFile);
    console.log(`✓ Captured Instructor Availability Tab (${vp.name})`);

    // Instructor Credentials & Gallery Tab
    await instPage.click('.portal-tabs button:has-text("Credentials & gallery")');
    await instPage.waitForSelector('.upload-form');
    const instCredFile = path.join(SCREENSHOT_DIR, `17_instructor_portal_credentials_${vp.name}.png`);
    await instPage.screenshot({ path: instCredFile, fullPage: true });
    captured.push(instCredFile);
    console.log(`✓ Captured Instructor Credentials Tab (${vp.name})`);

    // Instructor Payouts Tab
    await instPage.click('.portal-tabs button:has-text("Payouts")');
    await instPage.waitForSelector('.payment-row');
    const instPayoutFile = path.join(SCREENSHOT_DIR, `18_instructor_portal_payouts_${vp.name}.png`);
    await instPage.screenshot({ path: instPayoutFile, fullPage: true });
    captured.push(instPayoutFile);
    console.log(`✓ Captured Instructor Payouts Tab (${vp.name})`);

    await instContext.close();

    // 9. Admin Portal Shell
    const adminContext = await browser.newContext({ viewport: { width: vp.width, height: vp.height } });
    const adminPage = await adminContext.newPage();
    await adminPage.addInitScript((session) => {
      sessionStorage.setItem('yogasphere_session', JSON.stringify(session));
    }, mockAdminSession);
    await setupRoutes(adminPage, mockAdminSession.user);
    await adminPage.goto('http://localhost:5173/');
    await adminPage.evaluate(() => {
      const btn = document.querySelector('.nav-actions .text-btn') as HTMLButtonElement;
      if (btn) btn.click();
    });
    await adminPage.waitForSelector('.portal-shell');
    const adminFile = path.join(SCREENSHOT_DIR, `19_admin_portal_${vp.name}.png`);
    await adminPage.screenshot({ path: adminFile, fullPage: true });
    captured.push(adminFile);
    console.log(`✓ Captured Admin Portal (${vp.name})`);

    await adminContext.close();
  }

  await browser.close();
  console.log(`\nSuccessfully captured ${captured.length} screenshots across 3 viewports.`);
}

run().catch(err => {
  console.error('Screenshot capture failed:', err);
  process.exit(1);
});
