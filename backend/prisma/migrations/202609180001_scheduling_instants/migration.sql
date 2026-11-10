-- Additive only: no historical clock values or timezone assumptions are backfilled.
ALTER TABLE "instructors" ADD COLUMN "timezone" VARCHAR(100),
  ADD COLUMN "availability_timezone_confirmed" BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE "sessions" ADD COLUMN "start_at" TIMESTAMPTZ(6),
  ADD COLUMN "end_at" TIMESTAMPTZ(6), ADD COLUMN "timezone" VARCHAR(100);
ALTER TABLE "sessions" ADD CONSTRAINT "sessions_canonical_window" CHECK (
  (start_at IS NULL AND end_at IS NULL AND timezone IS NULL) OR
  (start_at IS NOT NULL AND end_at IS NOT NULL AND timezone IS NOT NULL
   AND end_at > start_at AND duration_minutes IS NOT NULL
   AND EXTRACT(EPOCH FROM (end_at - start_at)) = duration_minutes * 60));
CREATE INDEX "idx_sessions_instants" ON "sessions" ("instructor_id", "start_at", "end_at");
CREATE TABLE "instructor_blocked_dates" (
  "instructor_id" UUID NOT NULL REFERENCES "instructors"("id") ON DELETE CASCADE,
  "date" DATE NOT NULL,
  "reason" VARCHAR(250),
  PRIMARY KEY ("instructor_id", "date")
);
-- Backend service owns access; no public PostgREST policies are granted.
ALTER TABLE "instructor_blocked_dates" ENABLE ROW LEVEL SECURITY;
