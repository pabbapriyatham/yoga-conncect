# Yogasphere Development Status

## Branch and baseline

- Working branch: `feature/yogasphere-full-marketplace`.
- Baseline was clean `main` at `310edb4698ece8e529dba3441844be084c71f41f` before implementation.
- No `.env` values have been read or changed. No database migrations, seed commands, live payment calls, or production data changes have been performed.

## Current implementation

### Phase 0 — Repository baseline: complete

Verified the React 19, TypeScript, Vite frontend and Express 5, TypeScript, Prisma 7 backend. Existing route families cover authentication, public instructor/catalog data, clients, instructors, favorites, bookings, reviews, notifications, payments, and admin operations.

### Phase 1 — Authentication and API foundation: implemented; live DB acceptance pending

- Corrected login response parsing for the backend's top-level `{ token, user }` shape.
- Added typed API errors, request timeout/network handling, session storage (including migration from the old token key), current-user restoration through `GET /api/auth/me`, logout, and 401 handling.
- Instructor registration now displays the pending approval state rather than attempting login before approval.
- Added safe current-user backend endpoint and limited the auth rate limiter to registration/login.

### Phase 2 — Public marketplace: implemented; live DB acceptance pending

- Replaced hardcoded instructor cards and demo counts with backend-backed discovery.
- Added query, city, style, service, language, teaching mode, minimum rating, maximum price, verification filters, pagination, and loading/empty/error/retry states.
- Added the backend language filter.
- Instructor details now fetch the public API and display biography, public certifications, styles, services, languages, recurring availability, gallery, and recent reviews.

### Phase 3 — Client/student workflows: implemented against existing API contracts

- Student portal reads bookings, favorites, notifications, payment history/details, and profile.
- Profile editing, favorite changes, booking cancellation/rescheduling, eligible review submission, notification read state, and payment checkout are connected to API requests.

### Phase 4 — Instructor workflows: implemented against existing API contracts

- Instructor portal reads and updates profile, specialization/language catalogs, availability, blocked dates, bookings, notifications, and payout history.
- Booking status actions and certificate/gallery uploads use the existing backend endpoints and expected multipart field names.

### Phase 5 — Booking and payments: implemented; sandbox and persistence unverified

- Session requests, instructor accept/reject/complete actions, and student cancellation/rescheduling call the backend.
- Checkout is gated by explicit Razorpay mode and key configuration. Non-production cannot use a live key; payment confirmation is accepted only after server signature verification.
- No payment gateway request has been made. No isolated DB or Razorpay test credentials have been verified.

### Phase 6 — Reviews, favorites, notifications: UI/API wiring implemented

These student features call backend endpoints; live authorization and persistence are unverified.

### Phase 7 — Admin: core workflows implemented; additional operations remain

- Admin portal reads instructors, users, bookings, payments, reviews, and certificates; supports instructor approval/rejection/verification, user status updates with self-lockout protection, certificate decisions, review moderation, and confirmed refunds.
- Added safe admin certificate listing with short-lived signed URLs and user status endpoint.
- Analytics, configuration management, and durable audit-log integration are not established by this work.

### Phase 8 — Contact and account recovery: incomplete

No verified email/contact delivery provider or backend contact/password-reset workflow was found. Do not report email delivery or password recovery as working.

### Phase 9 — Validation: local/mock only

- Frontend `npm run build` passes after the accessibility fixes.
- Backend `npm test` passes: TypeScript build plus 65 tests, 0 failures. Tests use mocks and do not contact a live database/provider.
- The existing desktop Playwright suite completed: 26 passed, 5 failed. The five failures are stale/brittle audit assertions: admin expects the old “Admin portal” stub instead of “Platform control”; availability selector matches two rows; keyboard focus selector does not scope header/footer logo; two audits expect the old nested card button and Escape-not-closing defects. Two focused browser checks for mobile login access, Escape dismissal, and separate card controls passed.
- Chrome renders the homepage. Marketplace shows a clear API-unavailable state while backend port 3000 is stopped. No live DB journey has been run.
- These checks do not prove database transactions, storage access, gateway behavior, or production readiness.

### Phase 10 — Hosting and release: not started

No deployment configuration or production release was prepared.

## QA fixes in the current follow-up

- Mobile menu exposes login/register/account actions while open; hidden duplicate auth controls are not mounted while the menu is closed.
- Escape closes auth, instructor profile, booking, and payment dialogs.
- Instructor profile and favorite actions are separate buttons, without nested interactive semantics.
## Remaining acceptance blockers

- An explicitly approved, isolated development/test database target is required before live account, booking, or admin persistence checks.
- Supabase test storage access/policies and Razorpay test-mode configuration must be supplied/verified before provider workflows can be accepted.
- Contact and password-reset behavior needs an agreed delivery provider and product requirements.
- Run end-to-end tests against the isolated environment; manually verify responsive and keyboard behavior before release.

## Readiness

The frontend-to-API contract wiring and mocked checks are in place, but this is not a production-ready acceptance. Do not deploy or run live persistence/payment flows until the remaining environment and provider checks are completed.
