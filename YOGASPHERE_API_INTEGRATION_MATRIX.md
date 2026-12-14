# Yogasphere API Integration Matrix

Implementation contracts were checked against the repository's route/controller code. The verification column marks which workflows were exercised against a live service. No credentials or `.env` values are documented here.

| Feature | Frontend request/workflow | Backend endpoint(s) | Current verification |
|---|---|---|---|
| Register/login/session | Auth dialog, session restore and logout | `POST /api/auth/register`, `POST /api/auth/login`, `GET /api/auth/me` | Mocked backend tests; no live DB |
| Marketplace | Search, city, style, service, language, mode, rating, price, verified filters and paging | `GET /api/instructors` | Query validation tests; no live data |
| Instructor profile | Detail modal, public profile/certificates/availability/gallery/reviews | `GET /api/instructors/:id` | Source contract inspected; no live data |
| Catalogs | Style, service, language selection for instructors | `GET /api/catalog/yoga-styles`, `/services`, `/languages` | Source contract inspected |
| Student profile | Read/update personal profile | `GET/PATCH /api/clients/me` | API wired; no live DB |
| Instructor profile | Read/update own profile and classifications | `GET/PATCH /api/instructors/me`, specialization/language endpoints | API wired; no live DB |
| Public booking slots | Date-specific picker for standard sessions, with UTC offsets for repeated clocks | `GET /api/instructors/:id/booking-slots?date=YYYY-MM-DD` | Advisory list of starts from weekly availability in the instructor timezone. Excludes blocked dates, minimum notice and active bookings. Booking submission rechecks conflicts inside its transaction. |
| Instructor availability | Weekly windows and blocked dates | `/api/instructors/me/availability`, `/api/instructors/me/blocked-dates` | API wired; concurrency/timezone acceptance pending |
| Media | Certificate and gallery upload | `/api/instructors/me/certificates`, `/gallery` | Verified against Supabase Storage using disposable local PostgreSQL accounts. Certificate upload, owner and admin signed downloads, unsigned access denial, gallery upload and public read, and owner deletion passed. The Supabase plugin confirmed no fixture objects remained. |
| Favorites | List/add/remove | `/api/favorites`, `/api/favorites/:instructorId` | API wired; no live DB |
| Student bookings | List/detail/request/cancel/reschedule | `/api/bookings`, `/api/bookings/me`, `/api/bookings/:id`, `/cancel`, `/reschedule` | API wired; Postgres conflicts/transactions not live-tested |
| Instructor bookings | List and accept/reject/complete | `/api/instructors/me/bookings`, `/api/bookings/:id/accept|reject|complete` | API wired; no live DB |
| Reviews | List and submit eligible review | `/api/reviews/instructors/:instructorId/reviews`, `/api/reviews/:reviewId` | API wired; no live DB |
| Notifications | List, mark one/all read | `/api/notifications`, `/api/notifications/:id/read`, `/read-all` | API wired; no live DB |
| Payment | Read booking payment, create order, verify signature, view history | `/api/payments/bookings/:bookingId`, `/intent`, `/order`, `/api/payments/verify` | UI requires explicit mode/key; no sandbox/provider call |
| Payouts/refunds | Instructor payout read; admin refund with confirmation | `/api/payments/instructor/payouts`, `/api/payments/:paymentId/refund` | UI wired; provider not tested |
| Admin operations | Review draft instructor profiles and certificates, activate accounts, verify instructors, and publish or unpublish profiles; manage users, bookings, reviews and payments | `/api/admin/instructors/:id`, `/api/admin/certificates?instructor_id=UUID`, and other `/api/admin/*` routes | Admin role required. Profile publication and instructor verification are separate actions. |
| Health | Liveness/readiness | `/api/health`, `/api/ready` | Readiness contract mocked; backend currently not running |

## Known product/API gaps

- The public profile shows recurring availability. The booking modal loads date-specific standard session slots at 15-minute increments within each availability window. A listed slot is not reserved until submitted and accepted by the booking API.
- Draft instructor profiles are hidden from the public profile API. Uploaded gallery images have public object URLs as soon as they are uploaded. Private certificates appear on published profiles only as approved metadata without download URLs.
- No verified contact/email delivery or password-reset workflow was identified.
- Admin analytics, settings/configuration, and durable audit trail are not included in the implemented portal.
- Displaying checkout controls is not evidence of a real or tested payment; the server must verify the provider signature.
