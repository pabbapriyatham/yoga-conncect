# Yogasphere API Integration Matrix

Implementation contracts were checked against the repository's route/controller code. Runtime against a live database or provider is **not verified**. No credentials or `.env` values are documented here.

| Feature | Frontend request/workflow | Backend endpoint(s) | Current verification |
|---|---|---|---|
| Register/login/session | Auth dialog, session restore and logout | `POST /api/auth/register`, `POST /api/auth/login`, `GET /api/auth/me` | Mocked backend tests; no live DB |
| Marketplace | Search, city, style, service, language, mode, rating, price, verified filters and paging | `GET /api/instructors` | Query validation tests; no live data |
| Instructor profile | Detail modal, public profile/certificates/availability/gallery/reviews | `GET /api/instructors/:id` | Source contract inspected; no live data |
| Catalogs | Style, service, language selection for instructors | `GET /api/catalog/yoga-styles`, `/services`, `/languages` | Source contract inspected |
| Student profile | Read/update personal profile | `GET/PATCH /api/clients/me` | API wired; no live DB |
| Instructor profile | Read/update own profile and classifications | `GET/PATCH /api/instructors/me`, specialization/language endpoints | API wired; no live DB |
| Instructor availability | Weekly windows and blocked dates | `/api/instructors/me/availability`, `/api/instructors/me/blocked-dates` | API wired; concurrency/timezone acceptance pending |
| Media | Certificate and gallery upload | `/api/instructors/me/certificates`, `/gallery` | API wired; Supabase access/policies not live-tested |
| Favorites | List/add/remove | `/api/favorites`, `/api/favorites/:instructorId` | API wired; no live DB |
| Student bookings | List/detail/request/cancel/reschedule | `/api/bookings`, `/api/bookings/me`, `/api/bookings/:id`, `/cancel`, `/reschedule` | API wired; Postgres conflicts/transactions not live-tested |
| Instructor bookings | List and accept/reject/complete | `/api/instructors/me/bookings`, `/api/bookings/:id/accept|reject|complete` | API wired; no live DB |
| Reviews | List and submit eligible review | `/api/reviews/instructors/:instructorId/reviews`, `/api/reviews/:reviewId` | API wired; no live DB |
| Notifications | List, mark one/all read | `/api/notifications`, `/api/notifications/:id/read`, `/read-all` | API wired; no live DB |
| Payment | Read booking payment, create order, verify signature, view history | `/api/payments/bookings/:bookingId`, `/intent`, `/order`, `/api/payments/verify` | UI requires explicit mode/key; no sandbox/provider call |
| Payouts/refunds | Instructor payout read; admin refund with confirmation | `/api/payments/instructor/payouts`, `/api/payments/:paymentId/refund` | UI wired; provider not tested |
| Admin operations | Instructor/user/booking/payment/review/certificate lists; status/verification/moderation/refund actions | `/api/admin/*`, including added user-status and certificate listing routes | Mocked auth/validation checks; no live DB |
| Health | Liveness/readiness | `/api/health`, `/api/ready` | Readiness contract mocked; backend currently not running |

## Known product/API gaps

- Public instructor availability is recurring weekly availability, not a date-specific inventory of reservable slots. The booking API remains authoritative for conflict validation.
- No verified contact/email delivery or password-reset workflow was identified.
- Admin analytics, settings/configuration, and durable audit trail are not included in the implemented portal.
- Displaying checkout controls is not evidence of a real or tested payment; the server must verify the provider signature.
