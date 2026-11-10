-- Additive only. Existing instructors receive the documented one-hour default.
-- Historical session timestamps are not changed.
ALTER TABLE "instructors"
  ADD COLUMN "session_duration_minutes" INTEGER NOT NULL DEFAULT 60;

ALTER TABLE "instructors"
  ADD CONSTRAINT "instructors_session_duration_minutes_range"
  CHECK ("session_duration_minutes" BETWEEN 15 AND 480);
