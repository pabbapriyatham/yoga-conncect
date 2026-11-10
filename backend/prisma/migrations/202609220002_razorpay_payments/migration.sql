-- Phase D: additive Razorpay payment lifecycle metadata.
-- Existing payments remain valid and historical monetary values are not rewritten.
ALTER TYPE "transaction_status_enum" ADD VALUE IF NOT EXISTS 'AUTHORIZED';
ALTER TYPE "transaction_status_enum" ADD VALUE IF NOT EXISTS 'REFUND_PENDING';
