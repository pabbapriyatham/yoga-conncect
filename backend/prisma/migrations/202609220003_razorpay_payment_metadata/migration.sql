-- Phase D additive provider metadata, constraints, and webhook idempotency ledger.
ALTER TABLE "payments"
  ADD COLUMN "gateway_refund_id" VARCHAR(255),
  ADD COLUMN "provider" VARCHAR(30) NOT NULL DEFAULT 'RAZORPAY',
  ADD COLUMN "currency" VARCHAR(3) NOT NULL DEFAULT 'INR',
  ADD COLUMN "amount_subunits" BIGINT,
  ADD COLUMN "verified_at" TIMESTAMPTZ(6),
  ADD COLUMN "captured_at" TIMESTAMPTZ(6),
  ADD COLUMN "failed_at" TIMESTAMPTZ(6),
  ADD COLUMN "refunded_at" TIMESTAMPTZ(6),
  ADD COLUMN "failure_code" VARCHAR(100),
  ADD COLUMN "failure_description" VARCHAR(500),
  ADD COLUMN "order_creation_token" UUID,
  ADD COLUMN "order_creation_started_at" TIMESTAMPTZ(6),
  ADD COLUMN "refund_request_token" UUID,
  ADD COLUMN "refund_requested_at" TIMESTAMPTZ(6);

ALTER TABLE "payments"
  ADD CONSTRAINT "payments_amount_subunits_positive"
  CHECK ("amount_subunits" IS NULL OR "amount_subunits" > 0),
  ADD CONSTRAINT "payments_currency_format"
  CHECK ("currency" ~ '^[A-Z]{3}$');

CREATE UNIQUE INDEX "payments_gateway_order_id_key"
  ON "payments"("gateway_order_id");
CREATE UNIQUE INDEX "payments_gateway_payment_id_key"
  ON "payments"("gateway_payment_id");
CREATE UNIQUE INDEX "payments_gateway_refund_id_key"
  ON "payments"("gateway_refund_id");
CREATE INDEX "payments_session_id_transaction_status_idx"
  ON "payments"("session_id", "transaction_status");
CREATE UNIQUE INDEX "payments_one_open_attempt_per_session"
  ON "payments"("session_id")
  WHERE "transaction_status" IN ('PENDING', 'AUTHORIZED');

CREATE TABLE "payment_webhook_events" (
  "id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "provider" VARCHAR(30) NOT NULL DEFAULT 'RAZORPAY',
  "provider_event_id" VARCHAR(255) NOT NULL,
  "event_type" VARCHAR(100) NOT NULL,
  "payment_id" UUID,
  "payload_hash" VARCHAR(64) NOT NULL,
  "received_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "processed_at" TIMESTAMPTZ(6),
  CONSTRAINT "payment_webhook_events_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "payment_webhook_events_payment_id_fkey"
    FOREIGN KEY ("payment_id") REFERENCES "payments"("id")
    ON DELETE SET NULL ON UPDATE NO ACTION
);

CREATE UNIQUE INDEX "payment_webhook_events_provider_event_id_key"
  ON "payment_webhook_events"("provider_event_id");
CREATE INDEX "payment_webhook_events_payment_id_idx"
  ON "payment_webhook_events"("payment_id");
