# Yogasphere backend

Existing Express 5 / TypeScript API, Prisma 7 with PostgreSQL, and Supabase Storage.
No schema reset or destructive migration is required for the current fixes.

## Run and verify

```sh
npm ci
npm run build
npm start
npm run check:database
npm test
npm run test:integration
npm run test:scheduling:live
npm run test:payments:live
```

`npm run build` generates Prisma Client from the checked-in schema before compiling.
Client generation works without a database connection. Database CLI commands
such as migration deployment still require `DATABASE_URL`.

`npm test` builds and runs isolated controller and HTTP regression tests. Their
database boundary is mocked; they do not verify actual PostgreSQL locking or
storage uploads. `test:integration` runs the existing `scripts/testSuite.ts`
against port 3000. It creates test records in the configured database. Do not run
it against production. Its historical fixtures include directly signed JWTs and
fixed user IDs, and need valid active users for the strengthened authentication.
The live suites require
`RUN_DATABASE_TESTS=1` and a `TEST_DATABASE_URL` that identifies a different,
migrated PostgreSQL database from `DATABASE_URL`.

## Configuration

Backend settings include `DATABASE_URL`, `JWT_SECRET`, `SUPABASE_URL`, and
`SUPABASE_SECRET_KEY`. Optional settings include `PORT` (3000), `NODE_ENV`,
`FRONTEND_URL` (one origin or a comma-separated list of exact origins),
`PGSSLMODE`, and `DATABASE_SSL_CA` (PEM with literal newlines or escaped `\n`).
Store secrets in the backend's local `.env` or the host's secret manager.

Set `YOGASPHERE_MODE=directory` for the instructor-directory launch.
Signup, profile editing, administrator review and publication, and public
discovery remain available. Booking, scheduling, and payment endpoints return
HTTP 503. This includes the Razorpay webhook, so use directory mode on an
environment without in-flight transactions that need webhook processing.
In this mode the API starts without Razorpay credentials.

The default mode is `marketplace`. In production, marketplace mode requires
`RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET`, and `RAZORPAY_WEBHOOK_SECRET`.
The frontend reads the mode from `GET /api/features`. Use `VITE_API_URL` to
point it to the intended API.

Copy the PostgreSQL connection string from the active Supabase project's
Connect panel. Preserve its exact host, port, project-specific username, and
database. URL-encode special characters in the password. There are no fallback
credentials. A credential previously embedded in the source must be rotated
at the provider; removing it from current code does not remove it from Git history.

Remote PostgreSQL uses certificate verification by default. `PGSSLMODE=disable`
is intended for local development PostgreSQL. `no-verify` is an explicit
development-only diagnostic option; neither is accepted in production. A
provider CA can be supplied through `DATABASE_SSL_CA`. Do not disable verification
to deploy. `require`, `verify-ca`, and `verify-full` all verify certificates here.

The existing `certs/supabase-root-ca.crt` is loaded when `DATABASE_SSL_CA` is
absent; include that public CA file in deployment artifacts if relying on it.
`npm run check:database` performs only `SELECT 1`, requires verified TLS, exits
nonzero on failure, and reports a sanitized failure category. Storage access
does not prove PostgreSQL access: their credentials and endpoints differ.
If the provider rejects the tenant/user, supply the exact `DATABASE_URL` from
the active project's Connect panel in backend `.env` (including its host, port,
username, database and encoded password). Do not guess a region or pooler host.
Do not paste secrets into chat. Restore this check before running the mutating
integration suite against a dedicated test database.

`GET /api/health` is process liveness. `GET /api/ready` executes `SELECT 1` and
returns 503 if PostgreSQL is unavailable. Readiness does not check all schema
tables or Storage buckets. Configure deployment readiness against `/api/ready`.

## Important behavior

- Client registration atomically creates an ACTIVE user and client profile.
  Instructor registration remains PENDING until administrator activation.
  Existing PENDING clients are not modified automatically.
- JWT requests read current user role and account status. Suspended, deleted,
  or pending accounts cannot continue using previously issued tokens.
- Authentication is limited to 30 requests per IP per 15 minutes in each
  process. Reverse proxy trust is intentionally not inferred. Configure a
  trusted proxy and shared limiter store before multi-instance deployment.
- Browser origins must be configured explicitly in production. Development
  also permits HTTP localhost and loopback origins.
- Weekly availability and blocked dates are instructor-local calendar values.
  Each instructor must explicitly confirm a valid IANA timezone before
  publishing availability or accepting bookings; the browser timezone is never
  authoritative.
- New bookings persist canonical `start_at` and `end_at` UTC instants plus the
  instructor timezone used to resolve them. Legacy `session_date`, `start_time`,
  and `end_time` remain populated for compatibility, but historical rows are
  not rewritten or assigned an invented timezone.
- Booking creation and rescheduling resolve a local date/time with Temporal,
  reject nonexistent DST times, and require `earlier` or `later`
  disambiguation for repeated fall-back times. Instructor-local cross-midnight
  windows are rejected.
- Standard and trial durations are instructor-authoritative. `end_at` is
  derived by adding the duration to `start_at`; supplied duration/end values
  cannot override it. Minimum booking notice is stored in hours and compared
  against the actual UTC start instant.
- A trial is recorded once per instructor/client pair, including cancelled
  trials; policy for restoring cancelled trials is not implemented.
- Rescheduling preserves duration and price. Status updates use conditional
  writes so stale actions return 409 instead of overwriting a newer booking.
- Razorpay orders are created server-side with the official Node SDK. Only INR
  is currently accepted. Decimal booking fees are converted deterministically
  to paise using string/integer arithmetic; browser-supplied amount, currency,
  and payment state are ignored.
- Checkout signatures are verified with HMAC-SHA256 over the stored
  `order_id|payment_id`, then the payment is fetched from Razorpay and must be
  captured with the expected order, amount, and currency before local success.
- The webhook route consumes the raw request bytes before Express JSON parsing,
  verifies `X-Razorpay-Signature`, and deduplicates
  `x-razorpay-event-id`. Implemented payment events are
  `payment.authorized`, `payment.captured`, `payment.failed`, and `order.paid`;
  refund reconciliation handles `refund.processed` and `refund.failed`.
- Payment and yoga-session lifecycles remain separate. Payment success never
  marks a session completed. Full refunds are administrator-only and use the
  authoritative captured amount. Instructor payouts are not part of Phase D.
- Production marketplace startup validates all three Razorpay variables. Development
  endpoints return 503 when gateway configuration is absent. Configure Test
  Mode and Live Mode keys separately in the Razorpay Dashboard, and subscribe
  the public HTTPS webhook URL to the implemented events.
- Upload MIME labels are checked against basic signatures. Full decoding,
  malware scanning, and production bucket policies remain separate work.

## Remaining production work

Do not infer timezones for legacy bookings; they continue to use the legacy
fields until explicitly rescheduled into the canonical model. Instructor
payouts remain outside the payment-processing phase. Email verification,
password reset, structured
audit logs, distributed throttling, and deployment monitoring remain separate
production-hardening work. This backend is not yet certified production-ready.
