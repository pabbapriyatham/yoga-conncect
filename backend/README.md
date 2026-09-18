# Yogasphere backend

Existing Express 5 / TypeScript API, Prisma 7 with PostgreSQL, and Supabase Storage.
No schema reset or destructive migration is required for the current fixes.

## Run and verify

```sh
npm run build
npm start
npm test
npm run test:integration
```

`npm test` builds and runs isolated controller and HTTP regression tests. Their
database boundary is mocked; they do not verify actual PostgreSQL locking or
storage uploads. `test:integration` runs the existing `scripts/testSuite.ts`
against port 3000. It creates test records in the configured database. Do not run
it against production. Its historical fixtures include directly signed JWTs and
fixed user IDs, and need valid active users for the strengthened authentication.
It currently contains 57 tests, not the previously reported 40.

## Configuration

Use backend `.env` only for secrets. Required variables: `DATABASE_URL`,
`JWT_SECRET`, `SUPABASE_URL`, `SUPABASE_SECRET_KEY`. Optional: `PORT` (3000),
`NODE_ENV`, `FRONTEND_URL` (one origin, or comma-separated exact origins),
`PGSSLMODE`, `DATABASE_SSL_CA` (PEM with literal newlines or escaped `\n`).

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
- Bookings require an active published instructor and an available weekly
  interval, a canonical `YYYY-MM-DD` date, valid `HH:mm[:ss]` times, and a
  duration of 15–480 whole minutes. Trial duration must match the instructor's
  setting. A trial is recorded once per instructor/client pair, including
  cancelled trials; policy for restoring cancelled trials is not implemented.
- Date/time columns are timezone-free; UTC is used as a stable transport
  representation. There is no instructor timezone column. Location-specific
  timezone conversion, DST, same-day past-time validation, minimum booking
  notice, and holidays still require an explicit timezone policy.
- Rescheduling preserves duration and price. Status updates use conditional
  writes so stale actions return 409 instead of overwriting a newer booking.
- Payment intents are pending records only. Repeated calls reuse a pending
  record under a PostgreSQL row lock. No charge, transfer, refund, or Razorpay
  success is simulated. `processing_available` is false.
- Upload MIME labels are checked against basic signatures. Full decoding,
  malware scanning, and production bucket policies remain separate work.

## Remaining production work

Restore and verify the database connection; repair test fixtures to exercise
real active accounts; run live concurrency and upload tests. Review historical
TIME values written under a non-UTC server before deploying the clock fix.
Then implement/test Razorpay orders, signed verification and webhooks, durable
idempotency, refunds and payouts. Email verification, password reset, structured
audit logs, distributed throttling, timezone policy, and deployment monitoring
are not complete. This backend is not yet certified production-ready.
