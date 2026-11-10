-- CreateSchema
CREATE SCHEMA IF NOT EXISTS "public";

-- CreateEnum
CREATE TYPE "account_status" AS ENUM ('ACTIVE', 'INACTIVE', 'SUSPENDED', 'PENDING');

-- CreateEnum
CREATE TYPE "conversation_type_enum" AS ENUM ('CLIENT_INSTRUCTOR', 'CLIENT_ADMIN', 'ORGANIZATION_INSTRUCTOR', 'ORGANIZATION_ADMIN', 'GROUP');

-- CreateEnum
CREATE TYPE "message_type_enum" AS ENUM ('TEXT', 'IMAGE', 'FILE', 'VOICE', 'VIDEO', 'SYSTEM');

-- CreateEnum
CREATE TYPE "notification_type_enum" AS ENUM ('BOOKING', 'PAYMENT', 'REMINDER', 'REVIEW', 'SYSTEM', 'ORGANIZATION');

-- CreateEnum
CREATE TYPE "organization_request_status_enum" AS ENUM ('SUBMITTED', 'UNDER_REVIEW', 'QUOTATION_SENT', 'APPROVED', 'REJECTED', 'COMPLETED');

-- CreateEnum
CREATE TYPE "organization_type" AS ENUM ('SCHOOL', 'COLLEGE', 'CORPORATE', 'HOSPITAL', 'SENIOR_LIVING', 'RESIDENTIAL_COMMUNITY', 'NGO', 'OTHER');

-- CreateEnum
CREATE TYPE "participant_status_enum" AS ENUM ('INVITED', 'CONFIRMED', 'ATTENDED', 'CANCELLED', 'NO_SHOW');

-- CreateEnum
CREATE TYPE "payment_method_enum" AS ENUM ('RAZORPAY', 'UPI', 'CARD', 'NET_BANKING', 'WALLET', 'CASH', 'OTHER');

-- CreateEnum
CREATE TYPE "payment_status_enum" AS ENUM ('PENDING', 'PROCESSING', 'PAID', 'FAILED', 'REFUNDED');

-- CreateEnum
CREATE TYPE "payout_status_enum" AS ENUM ('PENDING', 'PROCESSING', 'COMPLETED', 'FAILED');

-- CreateEnum
CREATE TYPE "review_status_enum" AS ENUM ('VISIBLE', 'HIDDEN', 'REPORTED');

-- CreateEnum
CREATE TYPE "session_mode_enum" AS ENUM ('ONLINE', 'OFFLINE', 'HYBRID');

-- CreateEnum
CREATE TYPE "session_status_enum" AS ENUM ('PENDING', 'CONFIRMED', 'IN_PROGRESS', 'COMPLETED', 'CANCELLED', 'RESCHEDULED', 'NO_SHOW');

-- CreateEnum
CREATE TYPE "transaction_status_enum" AS ENUM ('PENDING', 'SUCCESS', 'FAILED', 'REFUNDED', 'PARTIALLY_REFUNDED');

-- CreateEnum
CREATE TYPE "user_role" AS ENUM ('CLIENT', 'INSTRUCTOR', 'ADMIN');

-- CreateEnum
CREATE TYPE "verification_level_enum" AS ENUM ('UNVERIFIED', 'PENDING', 'VERIFIED', 'PREMIUM_VERIFIED');

-- CreateEnum
CREATE TYPE "verification_status_enum" AS ENUM ('PENDING', 'UNDER_REVIEW', 'APPROVED', 'REJECTED', 'EXPIRED');

-- CreateTable
CREATE TABLE "availability" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "instructor_id" UUID NOT NULL,
    "day_of_week" SMALLINT NOT NULL,
    "start_time" TIME(6) NOT NULL,
    "end_time" TIME(6) NOT NULL,
    "is_available" BOOLEAN DEFAULT true,

    CONSTRAINT "availability_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "clients" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "user_id" UUID NOT NULL,
    "date_of_birth" DATE,
    "gender" VARCHAR(20),
    "emergency_contact" VARCHAR(20),
    "emergency_contact_name" VARCHAR(150),
    "health_conditions" TEXT,
    "yoga_experience" VARCHAR(50),
    "fitness_goals" TEXT,
    "preferred_session_type" VARCHAR(50),
    "preferred_language" VARCHAR(10),
    "created_at" TIMESTAMP(6) DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(6) DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "clients_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "conditions" (
    "id" SERIAL NOT NULL,
    "condition_name" VARCHAR(150) NOT NULL,
    "description" TEXT,

    CONSTRAINT "conditions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "conversation_participants" (
    "conversation_id" UUID NOT NULL,
    "user_id" UUID NOT NULL,
    "joined_at" TIMESTAMP(6) DEFAULT CURRENT_TIMESTAMP,
    "last_read_at" TIMESTAMP(6),
    "is_muted" BOOLEAN DEFAULT false,

    CONSTRAINT "conversation_participants_pkey" PRIMARY KEY ("conversation_id","user_id")
);

-- CreateTable
CREATE TABLE "conversations" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "conversation_type" "conversation_type_enum" NOT NULL,
    "session_id" UUID,
    "organization_id" UUID,
    "last_message_at" TIMESTAMP(6),
    "created_at" TIMESTAMP(6) DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "conversations_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "favorites" (
    "client_id" UUID NOT NULL,
    "instructor_id" UUID NOT NULL,
    "created_at" TIMESTAMP(6) DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "favorites_pkey" PRIMARY KEY ("client_id","instructor_id")
);

-- CreateTable
CREATE TABLE "instructor_certificates" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "instructor_id" UUID NOT NULL,
    "certificate_name" VARCHAR(255) NOT NULL,
    "issuing_organization" VARCHAR(255),
    "certificate_number" VARCHAR(100),
    "issue_date" DATE,
    "expiry_date" DATE,
    "certificate_url" TEXT,
    "verification_status" "verification_status_enum" DEFAULT 'PENDING',
    "created_at" TIMESTAMP(6) DEFAULT CURRENT_TIMESTAMP,
    "file_name" VARCHAR(255),
    "file_type" VARCHAR(50),
    "file_size" BIGINT,
    "verified_by" UUID,
    "verified_at" TIMESTAMP(6),
    "rejection_reason" TEXT,

    CONSTRAINT "instructor_certificates_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "instructor_conditions" (
    "instructor_id" UUID NOT NULL,
    "condition_id" INTEGER NOT NULL,
    "years_experience" INTEGER,

    CONSTRAINT "instructor_conditions_pkey" PRIMARY KEY ("instructor_id","condition_id")
);

-- CreateTable
CREATE TABLE "instructor_gallery" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "instructor_id" UUID NOT NULL,
    "image_url" TEXT NOT NULL,
    "caption" VARCHAR(255),
    "created_at" TIMESTAMP(6) DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "instructor_gallery_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "instructor_languages" (
    "instructor_id" UUID NOT NULL,
    "language_id" INTEGER NOT NULL,

    CONSTRAINT "instructor_languages_pkey" PRIMARY KEY ("instructor_id","language_id")
);

-- CreateTable
CREATE TABLE "instructor_payouts" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "instructor_id" UUID NOT NULL,
    "payment_id" UUID NOT NULL,
    "payout_amount" DECIMAL(10,2) NOT NULL,
    "payout_status" "payout_status_enum" DEFAULT 'PENDING',
    "payout_date" TIMESTAMP(6),
    "transaction_reference" VARCHAR(255),
    "created_at" TIMESTAMP(6) DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "instructor_payouts_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "instructor_services" (
    "instructor_id" UUID NOT NULL,
    "service_id" INTEGER NOT NULL,

    CONSTRAINT "instructor_services_pkey" PRIMARY KEY ("instructor_id","service_id")
);

-- CreateTable
CREATE TABLE "instructor_subscriptions" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "instructor_id" UUID NOT NULL,
    "plan_name" VARCHAR(100),
    "monthly_price" DECIMAL(10,2),
    "start_date" DATE,
    "end_date" DATE,
    "status" VARCHAR(20),
    "payment_id" UUID,
    "created_at" TIMESTAMP(6) DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "instructor_subscriptions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "instructor_trial_sessions" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "instructor_id" UUID NOT NULL,
    "client_id" UUID NOT NULL,
    "session_id" UUID,
    "used_at" TIMESTAMP(6) DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "instructor_trial_sessions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "instructor_yoga_styles" (
    "instructor_id" UUID NOT NULL,
    "yoga_style_id" INTEGER NOT NULL,

    CONSTRAINT "instructor_yoga_styles_pkey" PRIMARY KEY ("instructor_id","yoga_style_id")
);

-- CreateTable
CREATE TABLE "instructors" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "user_id" UUID NOT NULL,
    "headline" VARCHAR(200),
    "bio" TEXT,
    "experience_years" INTEGER DEFAULT 0,
    "hourly_rate" DECIMAL(10,2),
    "trial_session_price" DECIMAL(10,2),
    "group_session_price" DECIMAL(10,2),
    "corporate_session_price" DECIMAL(10,2),
    "city" VARCHAR(100),
    "state" VARCHAR(100),
    "country" VARCHAR(100),
    "average_rating" DECIMAL(3,2) DEFAULT 0,
    "total_reviews" INTEGER DEFAULT 0,
    "total_sessions" INTEGER DEFAULT 0,
    "verified" BOOLEAN DEFAULT false,
    "profile_completion" INTEGER DEFAULT 0,
    "teaching_mode" VARCHAR(20),
    "years_teaching" INTEGER,
    "response_time" VARCHAR(50),
    "created_at" TIMESTAMP(6) DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(6) DEFAULT CURRENT_TIMESTAMP,
    "profile_views" INTEGER DEFAULT 0,
    "years_on_platform" INTEGER DEFAULT 0,
    "response_rate" DECIMAL(5,2) DEFAULT 0,
    "featured" BOOLEAN DEFAULT false,
    "accepting_new_clients" BOOLEAN DEFAULT true,
    "last_active_at" TIMESTAMP(6),
    "qualification" VARCHAR(255),
    "certification_body" VARCHAR(255),
    "years_practicing" INTEGER,
    "teaching_since" DATE,
    "website" TEXT,
    "instagram_url" TEXT,
    "linkedin_url" TEXT,
    "youtube_url" TEXT,
    "currency" VARCHAR(10) DEFAULT 'INR',
    "cancellation_policy" TEXT,
    "max_group_size" INTEGER DEFAULT 1,
    "minimum_booking_notice" INTEGER DEFAULT 24,
    "address" TEXT,
    "latitude" DECIMAL(10,8),
    "longitude" DECIMAL(11,8),
    "profile_banner" TEXT,
    "profile_status" VARCHAR(20) DEFAULT 'DRAFT',
    "offers_free_trial" BOOLEAN DEFAULT true,
    "trial_duration_minutes" INTEGER DEFAULT 30,
    "verification_level" "verification_level_enum" DEFAULT 'UNVERIFIED',
    "verified_at" TIMESTAMP(6),
    "verified_by" UUID,

    CONSTRAINT "instructors_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "languages" (
    "id" SERIAL NOT NULL,
    "language_name" VARCHAR(100) NOT NULL,
    "language_code" VARCHAR(10) NOT NULL,

    CONSTRAINT "languages_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "message_attachments" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "message_id" UUID NOT NULL,
    "file_name" VARCHAR(255),
    "file_type" VARCHAR(50),
    "file_size" BIGINT,
    "file_url" TEXT NOT NULL,
    "uploaded_at" TIMESTAMP(6) DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "message_attachments_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "message_reactions" (
    "message_id" UUID NOT NULL,
    "user_id" UUID NOT NULL,
    "reaction" VARCHAR(20) NOT NULL,
    "created_at" TIMESTAMP(6) DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "message_reactions_pkey" PRIMARY KEY ("message_id","user_id")
);

-- CreateTable
CREATE TABLE "message_read_receipts" (
    "message_id" UUID NOT NULL,
    "user_id" UUID NOT NULL,
    "read_at" TIMESTAMP(6) DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "message_read_receipts_pkey" PRIMARY KEY ("message_id","user_id")
);

-- CreateTable
CREATE TABLE "messages" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "conversation_id" UUID NOT NULL,
    "sender_id" UUID NOT NULL,
    "message_type" "message_type_enum" DEFAULT 'TEXT',
    "message" TEXT,
    "attachment_url" TEXT,
    "is_edited" BOOLEAN DEFAULT false,
    "is_deleted" BOOLEAN DEFAULT false,
    "sent_at" TIMESTAMP(6) DEFAULT CURRENT_TIMESTAMP,
    "edited_at" TIMESTAMP(6),

    CONSTRAINT "messages_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "notifications" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "user_id" UUID NOT NULL,
    "title" VARCHAR(255) NOT NULL,
    "message" TEXT NOT NULL,
    "notification_type" "notification_type_enum",
    "is_read" BOOLEAN DEFAULT false,
    "redirect_url" TEXT,
    "created_at" TIMESTAMP(6) DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "notifications_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "organization_requests" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "organization_id" UUID NOT NULL,
    "service_id" INTEGER,
    "expected_participants" INTEGER,
    "preferred_start_date" DATE,
    "preferred_end_date" DATE,
    "preferred_days" VARCHAR(255),
    "preferred_time" VARCHAR(255),
    "budget" DECIMAL(10,2),
    "notes" TEXT,
    "status" "organization_request_status_enum" DEFAULT 'SUBMITTED',
    "created_at" TIMESTAMP(6) DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "organization_requests_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "organizations" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "user_id" UUID,
    "organization_name" VARCHAR(200) NOT NULL,
    "organization_type" "organization_type" NOT NULL,
    "contact_person" VARCHAR(150),
    "email" VARCHAR(255),
    "phone" VARCHAR(20),
    "website" TEXT,
    "city" VARCHAR(100),
    "state" VARCHAR(100),
    "country" VARCHAR(100),
    "address" TEXT,
    "total_members" INTEGER,
    "created_at" TIMESTAMP(6) DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(6) DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "organizations_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "payments" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "session_id" UUID NOT NULL,
    "client_id" UUID NOT NULL,
    "instructor_id" UUID NOT NULL,
    "payment_method" "payment_method_enum" NOT NULL,
    "transaction_status" "transaction_status_enum" DEFAULT 'PENDING',
    "amount" DECIMAL(10,2) NOT NULL,
    "discount" DECIMAL(10,2) DEFAULT 0,
    "coupon_code" VARCHAR(50),
    "tax_amount" DECIMAL(10,2) DEFAULT 0,
    "platform_commission" DECIMAL(10,2) DEFAULT 0,
    "instructor_earning" DECIMAL(10,2) DEFAULT 0,
    "gateway_transaction_id" VARCHAR(255),
    "gateway_order_id" VARCHAR(255),
    "gateway_payment_id" VARCHAR(255),
    "invoice_number" VARCHAR(100),
    "payment_date" TIMESTAMP(6),
    "refund_amount" DECIMAL(10,2) DEFAULT 0,
    "refund_reason" TEXT,
    "created_at" TIMESTAMP(6) DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(6) DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "payments_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "reviews" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "session_id" UUID NOT NULL,
    "client_id" UUID NOT NULL,
    "instructor_id" UUID NOT NULL,
    "rating" SMALLINT NOT NULL,
    "review_title" VARCHAR(255),
    "review" TEXT,
    "would_recommend" BOOLEAN DEFAULT true,
    "anonymous" BOOLEAN DEFAULT false,
    "review_status" "review_status_enum" DEFAULT 'VISIBLE',
    "created_at" TIMESTAMP(6) DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(6) DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "reviews_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "services" (
    "id" SERIAL NOT NULL,
    "service_name" VARCHAR(150) NOT NULL,
    "description" TEXT,

    CONSTRAINT "services_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "session_participants" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "session_id" UUID NOT NULL,
    "client_id" UUID NOT NULL,
    "participant_status" "participant_status_enum" DEFAULT 'CONFIRMED',
    "attendance_time" TIMESTAMP(6),
    "notes" TEXT,
    "created_at" TIMESTAMP(6) DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "session_participants_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "sessions" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "client_id" UUID NOT NULL,
    "instructor_id" UUID NOT NULL,
    "organization_id" UUID,
    "service_id" INTEGER,
    "session_title" VARCHAR(255),
    "session_description" TEXT,
    "session_date" DATE NOT NULL,
    "start_time" TIME(6) NOT NULL,
    "end_time" TIME(6) NOT NULL,
    "duration_minutes" INTEGER,
    "session_mode" "session_mode_enum",
    "meeting_link" TEXT,
    "location" TEXT,
    "session_fee" DECIMAL(10,2),
    "platform_fee" DECIMAL(10,2),
    "instructor_amount" DECIMAL(10,2),
    "payment_status" "payment_status_enum" DEFAULT 'PENDING',
    "session_status" "session_status_enum" DEFAULT 'PENDING',
    "cancellation_reason" TEXT,
    "cancelled_by" UUID,
    "notes" TEXT,
    "created_at" TIMESTAMP(6) DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(6) DEFAULT CURRENT_TIMESTAMP,
    "maximum_participants" INTEGER DEFAULT 1,
    "minimum_participants" INTEGER DEFAULT 1,
    "current_participants" INTEGER DEFAULT 0,
    "is_group_session" BOOLEAN DEFAULT false,

    CONSTRAINT "sessions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "users" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "full_name" VARCHAR(150) NOT NULL,
    "email" VARCHAR(255) NOT NULL,
    "phone" VARCHAR(20),
    "password_hash" TEXT NOT NULL,
    "role" "user_role" NOT NULL,
    "profile_photo" TEXT,
    "preferred_language" VARCHAR(10) DEFAULT 'en',
    "is_email_verified" BOOLEAN DEFAULT false,
    "account_status" "account_status" DEFAULT 'PENDING',
    "last_login" TIMESTAMP(6),
    "created_at" TIMESTAMP(6) DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(6) DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "users_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "yoga_styles" (
    "id" SERIAL NOT NULL,
    "style_name" VARCHAR(100) NOT NULL,
    "description" TEXT,

    CONSTRAINT "yoga_styles_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "clients_user_id_key" ON "clients"("user_id");

-- CreateIndex
CREATE UNIQUE INDEX "conditions_condition_name_key" ON "conditions"("condition_name");

-- CreateIndex
CREATE UNIQUE INDEX "unique_trial_per_instructor" ON "instructor_trial_sessions"("instructor_id", "client_id");

-- CreateIndex
CREATE UNIQUE INDEX "instructors_user_id_key" ON "instructors"("user_id");

-- CreateIndex
CREATE UNIQUE INDEX "languages_language_name_key" ON "languages"("language_name");

-- CreateIndex
CREATE UNIQUE INDEX "languages_language_code_key" ON "languages"("language_code");

-- CreateIndex
CREATE UNIQUE INDEX "organizations_user_id_key" ON "organizations"("user_id");

-- CreateIndex
CREATE UNIQUE INDEX "reviews_session_id_key" ON "reviews"("session_id");

-- CreateIndex
CREATE UNIQUE INDEX "services_service_name_key" ON "services"("service_name");

-- CreateIndex
CREATE UNIQUE INDEX "unique_session_client" ON "session_participants"("session_id", "client_id");

-- CreateIndex
CREATE INDEX "idx_sessions_client" ON "sessions"("client_id");

-- CreateIndex
CREATE INDEX "idx_sessions_date" ON "sessions"("session_date");

-- CreateIndex
CREATE INDEX "idx_sessions_instructor" ON "sessions"("instructor_id");

-- CreateIndex
CREATE INDEX "idx_sessions_payment" ON "sessions"("payment_status");

-- CreateIndex
CREATE INDEX "idx_sessions_status" ON "sessions"("session_status");

-- CreateIndex
CREATE UNIQUE INDEX "users_email_key" ON "users"("email");

-- CreateIndex
CREATE UNIQUE INDEX "users_phone_key" ON "users"("phone");

-- CreateIndex
CREATE UNIQUE INDEX "yoga_styles_style_name_key" ON "yoga_styles"("style_name");

-- AddForeignKey
ALTER TABLE "availability" ADD CONSTRAINT "availability_instructor_id_fkey" FOREIGN KEY ("instructor_id") REFERENCES "instructors"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "clients" ADD CONSTRAINT "fk_client_user" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "conversation_participants" ADD CONSTRAINT "conversation_participants_conversation_id_fkey" FOREIGN KEY ("conversation_id") REFERENCES "conversations"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "conversation_participants" ADD CONSTRAINT "conversation_participants_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "conversations" ADD CONSTRAINT "conversations_organization_id_fkey" FOREIGN KEY ("organization_id") REFERENCES "organizations"("id") ON DELETE SET NULL ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "conversations" ADD CONSTRAINT "conversations_session_id_fkey" FOREIGN KEY ("session_id") REFERENCES "sessions"("id") ON DELETE SET NULL ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "favorites" ADD CONSTRAINT "favorites_client_id_fkey" FOREIGN KEY ("client_id") REFERENCES "clients"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "favorites" ADD CONSTRAINT "favorites_instructor_id_fkey" FOREIGN KEY ("instructor_id") REFERENCES "instructors"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "instructor_certificates" ADD CONSTRAINT "fk_certificate_verified_by" FOREIGN KEY ("verified_by") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "instructor_certificates" ADD CONSTRAINT "instructor_certificates_instructor_id_fkey" FOREIGN KEY ("instructor_id") REFERENCES "instructors"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "instructor_conditions" ADD CONSTRAINT "instructor_conditions_condition_id_fkey" FOREIGN KEY ("condition_id") REFERENCES "conditions"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "instructor_conditions" ADD CONSTRAINT "instructor_conditions_instructor_id_fkey" FOREIGN KEY ("instructor_id") REFERENCES "instructors"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "instructor_gallery" ADD CONSTRAINT "instructor_gallery_instructor_id_fkey" FOREIGN KEY ("instructor_id") REFERENCES "instructors"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "instructor_languages" ADD CONSTRAINT "instructor_languages_instructor_id_fkey" FOREIGN KEY ("instructor_id") REFERENCES "instructors"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "instructor_languages" ADD CONSTRAINT "instructor_languages_language_id_fkey" FOREIGN KEY ("language_id") REFERENCES "languages"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "instructor_payouts" ADD CONSTRAINT "instructor_payouts_instructor_id_fkey" FOREIGN KEY ("instructor_id") REFERENCES "instructors"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "instructor_payouts" ADD CONSTRAINT "instructor_payouts_payment_id_fkey" FOREIGN KEY ("payment_id") REFERENCES "payments"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "instructor_services" ADD CONSTRAINT "instructor_services_instructor_id_fkey" FOREIGN KEY ("instructor_id") REFERENCES "instructors"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "instructor_services" ADD CONSTRAINT "instructor_services_service_id_fkey" FOREIGN KEY ("service_id") REFERENCES "services"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "instructor_subscriptions" ADD CONSTRAINT "instructor_subscriptions_instructor_id_fkey" FOREIGN KEY ("instructor_id") REFERENCES "instructors"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "instructor_trial_sessions" ADD CONSTRAINT "instructor_trial_sessions_client_id_fkey" FOREIGN KEY ("client_id") REFERENCES "clients"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "instructor_trial_sessions" ADD CONSTRAINT "instructor_trial_sessions_instructor_id_fkey" FOREIGN KEY ("instructor_id") REFERENCES "instructors"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "instructor_trial_sessions" ADD CONSTRAINT "instructor_trial_sessions_session_id_fkey" FOREIGN KEY ("session_id") REFERENCES "sessions"("id") ON DELETE SET NULL ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "instructor_yoga_styles" ADD CONSTRAINT "instructor_yoga_styles_instructor_id_fkey" FOREIGN KEY ("instructor_id") REFERENCES "instructors"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "instructor_yoga_styles" ADD CONSTRAINT "instructor_yoga_styles_yoga_style_id_fkey" FOREIGN KEY ("yoga_style_id") REFERENCES "yoga_styles"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "instructors" ADD CONSTRAINT "fk_instructor_user" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "instructors" ADD CONSTRAINT "fk_verified_admin" FOREIGN KEY ("verified_by") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "message_attachments" ADD CONSTRAINT "message_attachments_message_id_fkey" FOREIGN KEY ("message_id") REFERENCES "messages"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "message_reactions" ADD CONSTRAINT "message_reactions_message_id_fkey" FOREIGN KEY ("message_id") REFERENCES "messages"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "message_reactions" ADD CONSTRAINT "message_reactions_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "message_read_receipts" ADD CONSTRAINT "message_read_receipts_message_id_fkey" FOREIGN KEY ("message_id") REFERENCES "messages"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "message_read_receipts" ADD CONSTRAINT "message_read_receipts_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "messages" ADD CONSTRAINT "messages_conversation_id_fkey" FOREIGN KEY ("conversation_id") REFERENCES "conversations"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "messages" ADD CONSTRAINT "messages_sender_id_fkey" FOREIGN KEY ("sender_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "notifications" ADD CONSTRAINT "notifications_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "organization_requests" ADD CONSTRAINT "organization_requests_organization_id_fkey" FOREIGN KEY ("organization_id") REFERENCES "organizations"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "organization_requests" ADD CONSTRAINT "organization_requests_service_id_fkey" FOREIGN KEY ("service_id") REFERENCES "services"("id") ON DELETE SET NULL ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "organizations" ADD CONSTRAINT "fk_organization_user" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "payments" ADD CONSTRAINT "payments_client_id_fkey" FOREIGN KEY ("client_id") REFERENCES "clients"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "payments" ADD CONSTRAINT "payments_instructor_id_fkey" FOREIGN KEY ("instructor_id") REFERENCES "instructors"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "payments" ADD CONSTRAINT "payments_session_id_fkey" FOREIGN KEY ("session_id") REFERENCES "sessions"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "reviews" ADD CONSTRAINT "reviews_client_id_fkey" FOREIGN KEY ("client_id") REFERENCES "clients"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "reviews" ADD CONSTRAINT "reviews_instructor_id_fkey" FOREIGN KEY ("instructor_id") REFERENCES "instructors"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "reviews" ADD CONSTRAINT "reviews_session_id_fkey" FOREIGN KEY ("session_id") REFERENCES "sessions"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "session_participants" ADD CONSTRAINT "session_participants_client_id_fkey" FOREIGN KEY ("client_id") REFERENCES "clients"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "session_participants" ADD CONSTRAINT "session_participants_session_id_fkey" FOREIGN KEY ("session_id") REFERENCES "sessions"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "sessions" ADD CONSTRAINT "sessions_cancelled_by_fkey" FOREIGN KEY ("cancelled_by") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "sessions" ADD CONSTRAINT "sessions_client_id_fkey" FOREIGN KEY ("client_id") REFERENCES "clients"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "sessions" ADD CONSTRAINT "sessions_instructor_id_fkey" FOREIGN KEY ("instructor_id") REFERENCES "instructors"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "sessions" ADD CONSTRAINT "sessions_organization_id_fkey" FOREIGN KEY ("organization_id") REFERENCES "organizations"("id") ON DELETE SET NULL ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "sessions" ADD CONSTRAINT "sessions_service_id_fkey" FOREIGN KEY ("service_id") REFERENCES "services"("id") ON DELETE SET NULL ON UPDATE NO ACTION;
