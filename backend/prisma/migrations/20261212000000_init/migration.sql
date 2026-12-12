-- CreateSchema
CREATE SCHEMA IF NOT EXISTS "public";

-- CreateEnum
CREATE TYPE "TenantStatus" AS ENUM ('ACTIVE', 'INACTIVE');

-- CreateEnum
CREATE TYPE "UserRole" AS ENUM ('CITIZEN', 'DRIVER', 'SUPERVISOR', 'ADMIN');

-- CreateEnum
CREATE TYPE "RecordStatus" AS ENUM ('ACTIVE', 'INACTIVE');

-- CreateEnum
CREATE TYPE "VehicleStatus" AS ENUM ('ACTIVE', 'MAINTENANCE', 'INACTIVE');

-- CreateEnum
CREATE TYPE "WasteType" AS ENUM ('WET', 'DRY', 'E_WASTE', 'HOSPITAL', 'GREEN', 'CD_WASTE');

-- CreateEnum
CREATE TYPE "PriorityLevel" AS ENUM ('High', 'Medium', 'Low');

-- CreateEnum
CREATE TYPE "ComplaintStatus" AS ENUM ('SUBMITTED', 'UNDER_REVIEW', 'ASSIGNED', 'IN_PROGRESS', 'PENDING_VERIFICATION', 'RESOLVED', 'REJECTED');

-- CreateEnum
CREATE TYPE "AssignmentStatus" AS ENUM ('ACTIVE', 'REASSIGNED', 'COMPLETED', 'CANCELLED');

-- CreateEnum
CREATE TYPE "EvidenceKind" AS ENUM ('BEFORE', 'AFTER');

-- CreateEnum
CREATE TYPE "FeedbackRating" AS ENUM ('satisfied', 'neutral', 'unsatisfied');

-- CreateEnum
CREATE TYPE "EventPickupStatus" AS ENUM ('REQUESTED', 'DISPATCH_APPROVED', 'COMPLETED', 'DECLINED');

-- CreateEnum
CREATE TYPE "NotificationSeverity" AS ENUM ('info', 'warning', 'critical', 'success');

-- CreateEnum
CREATE TYPE "NotificationCategory" AS ENUM ('VEHICLE_NEARBY', 'SYSTEM_CRITICAL', 'COMPLAINT_UPDATE', 'EVENT_DISPATCH');

-- CreateTable
CREATE TABLE "tenants" (
    "id" TEXT NOT NULL,
    "slug" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "city" TEXT NOT NULL,
    "state" TEXT NOT NULL,
    "timezone" TEXT NOT NULL DEFAULT 'Asia/Kolkata',
    "status" "TenantStatus" NOT NULL DEFAULT 'ACTIVE',
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "tenants_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "users" (
    "id" TEXT NOT NULL,
    "tenant_id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "phone" TEXT,
    "password_hash" TEXT NOT NULL,
    "role" "UserRole" NOT NULL DEFAULT 'CITIZEN',
    "scope" TEXT NOT NULL DEFAULT 'Nashik Municipal Corporation',
    "driver_code" TEXT,
    "vehicle_number" TEXT,
    "status" "RecordStatus" NOT NULL DEFAULT 'ACTIVE',
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "users_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "refresh_sessions" (
    "id" TEXT NOT NULL,
    "tenant_id" TEXT NOT NULL,
    "user_id" TEXT NOT NULL,
    "token_hash" TEXT NOT NULL,
    "expires_at" TIMESTAMP(3) NOT NULL,
    "revoked_at" TIMESTAMP(3),
    "user_agent" TEXT,
    "ip_address" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "refresh_sessions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "wards" (
    "id" TEXT NOT NULL,
    "tenant_id" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "zone" TEXT NOT NULL,
    "status" "RecordStatus" NOT NULL DEFAULT 'ACTIVE',
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "wards_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "areas" (
    "id" TEXT NOT NULL,
    "tenant_id" TEXT NOT NULL,
    "ward_id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "status" "RecordStatus" NOT NULL DEFAULT 'ACTIVE',
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "areas_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "waste_categories" (
    "id" TEXT NOT NULL,
    "tenant_id" TEXT NOT NULL,
    "key" TEXT NOT NULL,
    "label" TEXT NOT NULL,
    "default_waste_type" "WasteType" NOT NULL,
    "description" TEXT,
    "status" "RecordStatus" NOT NULL DEFAULT 'ACTIVE',
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "waste_categories_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "vehicles" (
    "id" TEXT NOT NULL,
    "tenant_id" TEXT NOT NULL,
    "registration" TEXT NOT NULL,
    "type" TEXT NOT NULL,
    "zone" TEXT NOT NULL,
    "status" "VehicleStatus" NOT NULL DEFAULT 'ACTIVE',
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "vehicles_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "collection_schedules" (
    "id" TEXT NOT NULL,
    "tenant_id" TEXT NOT NULL,
    "ward_area" TEXT NOT NULL,
    "window_ist" TEXT NOT NULL,
    "frequency" TEXT NOT NULL,
    "vehicle_reg" TEXT NOT NULL,
    "effective_from" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "status" "RecordStatus" NOT NULL DEFAULT 'ACTIVE',
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "collection_schedules_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "complaints" (
    "id" TEXT NOT NULL,
    "tenant_id" TEXT NOT NULL,
    "reference" TEXT NOT NULL,
    "citizen_id" TEXT NOT NULL,
    "ward_id" TEXT,
    "area_id" TEXT,
    "ward_label" TEXT NOT NULL,
    "area_label" TEXT NOT NULL,
    "zone" TEXT NOT NULL DEFAULT 'Zone A',
    "category_id" TEXT,
    "category_key" TEXT NOT NULL,
    "category_label" TEXT NOT NULL,
    "waste_type" "WasteType" NOT NULL,
    "title" TEXT NOT NULL,
    "description" TEXT NOT NULL,
    "latitude" DOUBLE PRECISION,
    "longitude" DOUBLE PRECISION,
    "priority" "PriorityLevel" NOT NULL DEFAULT 'Medium',
    "status" "ComplaintStatus" NOT NULL DEFAULT 'SUBMITTED',
    "assigned_driver_id" TEXT,
    "assigned_vehicle_id" TEXT,
    "assigned_vehicle_reg" TEXT,
    "driver_completion_note" TEXT,
    "blocker_note" TEXT,
    "return_reason" TEXT,
    "rejection_reason" TEXT,
    "internal_notes" TEXT,
    "idempotency_key" TEXT,
    "submitted_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "reviewed_at" TIMESTAMP(3),
    "assigned_at" TIMESTAMP(3),
    "started_at" TIMESTAMP(3),
    "submitted_verify_at" TIMESTAMP(3),
    "resolved_at" TIMESTAMP(3),
    "rejected_at" TIMESTAMP(3),
    "deleted_at" TIMESTAMP(3),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "complaints_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "complaint_status_history" (
    "id" TEXT NOT NULL,
    "tenant_id" TEXT NOT NULL,
    "complaint_id" TEXT NOT NULL,
    "previous_status" "ComplaintStatus",
    "new_status" "ComplaintStatus" NOT NULL,
    "status_label" TEXT NOT NULL,
    "tone" TEXT NOT NULL DEFAULT 'outline',
    "description" TEXT NOT NULL,
    "reason" TEXT,
    "actor_id" TEXT,
    "actor_name" TEXT NOT NULL,
    "actor_role" "UserRole" NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "complaint_status_history_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "assignments" (
    "id" TEXT NOT NULL,
    "tenant_id" TEXT NOT NULL,
    "complaint_id" TEXT NOT NULL,
    "driver_id" TEXT NOT NULL,
    "vehicle_id" TEXT NOT NULL,
    "assigned_by_id" TEXT NOT NULL,
    "status" "AssignmentStatus" NOT NULL DEFAULT 'ACTIVE',
    "reason" TEXT,
    "assigned_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "ended_at" TIMESTAMP(3),

    CONSTRAINT "assignments_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "evidence_attachments" (
    "id" TEXT NOT NULL,
    "tenant_id" TEXT NOT NULL,
    "complaint_id" TEXT,
    "uploaded_by_id" TEXT NOT NULL,
    "kind" "EvidenceKind" NOT NULL DEFAULT 'BEFORE',
    "storage_key" TEXT NOT NULL,
    "original_name" TEXT NOT NULL,
    "mime_type" TEXT NOT NULL,
    "size_bytes" INTEGER NOT NULL,
    "meta_text" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "evidence_attachments_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "complaint_feedback" (
    "id" TEXT NOT NULL,
    "tenant_id" TEXT NOT NULL,
    "complaint_id" TEXT NOT NULL,
    "citizen_id" TEXT NOT NULL,
    "rating" "FeedbackRating" NOT NULL,
    "comment" TEXT NOT NULL,
    "submitted_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "complaint_feedback_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "vehicle_routes" (
    "id" TEXT NOT NULL,
    "tenant_id" TEXT NOT NULL,
    "route_code" TEXT NOT NULL,
    "ward_area" TEXT NOT NULL,
    "ward_name" TEXT NOT NULL,
    "window_ist" TEXT NOT NULL,
    "frequency" TEXT NOT NULL,
    "vehicle_reg" TEXT NOT NULL,
    "vehicle_type" TEXT NOT NULL,
    "driver_name" TEXT NOT NULL,
    "driver_phone" TEXT NOT NULL,
    "waste_type" TEXT NOT NULL,
    "current_stop_index" INTEGER NOT NULL DEFAULT 0,
    "current_lat" DOUBLE PRECISION NOT NULL,
    "current_lng" DOUBLE PRECISION NOT NULL,
    "eta_minutes_to_next" INTEGER NOT NULL DEFAULT 5,
    "delay_minutes" INTEGER NOT NULL DEFAULT 0,
    "speed_kmh" INTEGER NOT NULL DEFAULT 20,
    "live_gps_active" BOOLEAN NOT NULL DEFAULT false,
    "last_ping_ist" TEXT NOT NULL,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "vehicle_routes_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "vehicle_route_stops" (
    "id" TEXT NOT NULL,
    "tenant_id" TEXT NOT NULL,
    "route_id" TEXT NOT NULL,
    "stop_order" INTEGER NOT NULL,
    "stop_name" TEXT NOT NULL,
    "landmark" TEXT NOT NULL,
    "scheduled_time_ist" TEXT NOT NULL,
    "eta_time_ist" TEXT NOT NULL,
    "coords" TEXT NOT NULL,
    "lat" DOUBLE PRECISION NOT NULL,
    "lng" DOUBLE PRECISION NOT NULL,
    "qr_stop_code" TEXT NOT NULL,
    "visited_at_ist" TEXT,
    "visited_by_driver" TEXT,

    CONSTRAINT "vehicle_route_stops_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "pinned_route_stops" (
    "id" TEXT NOT NULL,
    "tenant_id" TEXT NOT NULL,
    "user_id" TEXT NOT NULL,
    "route_id" TEXT NOT NULL,
    "stop_id" TEXT NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "pinned_route_stops_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "event_pickup_requests" (
    "id" TEXT NOT NULL,
    "tenant_id" TEXT NOT NULL,
    "reference" TEXT NOT NULL,
    "citizen_id" TEXT NOT NULL,
    "citizen_name" TEXT NOT NULL,
    "citizen_phone" TEXT NOT NULL,
    "event_name" TEXT NOT NULL,
    "event_date" TEXT NOT NULL,
    "time_window" TEXT NOT NULL,
    "guest_scale" TEXT NOT NULL,
    "waste_type" "WasteType" NOT NULL,
    "ward" TEXT NOT NULL,
    "area_address" TEXT NOT NULL,
    "assigned_vehicle_reg" TEXT NOT NULL,
    "assigned_driver_id" TEXT,
    "assigned_driver_name" TEXT,
    "notes" TEXT,
    "decline_reason" TEXT,
    "status" "EventPickupStatus" NOT NULL DEFAULT 'REQUESTED',
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "event_pickup_requests_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "notifications" (
    "id" TEXT NOT NULL,
    "tenant_id" TEXT NOT NULL,
    "recipient_role" "UserRole" NOT NULL,
    "recipient_user_id" TEXT,
    "title" TEXT NOT NULL,
    "message" TEXT NOT NULL,
    "severity" "NotificationSeverity" NOT NULL DEFAULT 'info',
    "category" "NotificationCategory" NOT NULL,
    "read" BOOLEAN NOT NULL DEFAULT false,
    "action_route" TEXT,
    "action_label" TEXT,
    "related_entity_id" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "notifications_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "audit_logs" (
    "id" TEXT NOT NULL,
    "tenant_id" TEXT NOT NULL,
    "actor_id" TEXT,
    "actor_label" TEXT NOT NULL,
    "action" TEXT NOT NULL,
    "target_entity" TEXT NOT NULL,
    "summary" TEXT NOT NULL,
    "tone" TEXT NOT NULL DEFAULT 'default',
    "reason" TEXT,
    "request_id" TEXT,
    "metadata" JSONB,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "audit_logs_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "tenants_slug_key" ON "tenants"("slug");

-- CreateIndex
CREATE INDEX "users_tenant_id_role_status_idx" ON "users"("tenant_id", "role", "status");

-- CreateIndex
CREATE UNIQUE INDEX "users_tenant_id_email_key" ON "users"("tenant_id", "email");

-- CreateIndex
CREATE UNIQUE INDEX "users_tenant_id_driver_code_key" ON "users"("tenant_id", "driver_code");

-- CreateIndex
CREATE UNIQUE INDEX "refresh_sessions_token_hash_key" ON "refresh_sessions"("token_hash");

-- CreateIndex
CREATE INDEX "refresh_sessions_tenant_id_user_id_revoked_at_idx" ON "refresh_sessions"("tenant_id", "user_id", "revoked_at");

-- CreateIndex
CREATE INDEX "wards_tenant_id_status_idx" ON "wards"("tenant_id", "status");

-- CreateIndex
CREATE UNIQUE INDEX "wards_tenant_id_code_key" ON "wards"("tenant_id", "code");

-- CreateIndex
CREATE INDEX "areas_tenant_id_ward_id_status_idx" ON "areas"("tenant_id", "ward_id", "status");

-- CreateIndex
CREATE UNIQUE INDEX "areas_tenant_id_ward_id_name_key" ON "areas"("tenant_id", "ward_id", "name");

-- CreateIndex
CREATE INDEX "waste_categories_tenant_id_status_idx" ON "waste_categories"("tenant_id", "status");

-- CreateIndex
CREATE UNIQUE INDEX "waste_categories_tenant_id_key_key" ON "waste_categories"("tenant_id", "key");

-- CreateIndex
CREATE INDEX "vehicles_tenant_id_status_idx" ON "vehicles"("tenant_id", "status");

-- CreateIndex
CREATE UNIQUE INDEX "vehicles_tenant_id_registration_key" ON "vehicles"("tenant_id", "registration");

-- CreateIndex
CREATE INDEX "collection_schedules_tenant_id_status_idx" ON "collection_schedules"("tenant_id", "status");

-- CreateIndex
CREATE INDEX "complaints_tenant_id_status_deleted_at_idx" ON "complaints"("tenant_id", "status", "deleted_at");

-- CreateIndex
CREATE INDEX "complaints_tenant_id_ward_label_deleted_at_idx" ON "complaints"("tenant_id", "ward_label", "deleted_at");

-- CreateIndex
CREATE INDEX "complaints_tenant_id_created_at_idx" ON "complaints"("tenant_id", "created_at" DESC);

-- CreateIndex
CREATE INDEX "complaints_tenant_id_assigned_driver_id_status_deleted_at_idx" ON "complaints"("tenant_id", "assigned_driver_id", "status", "deleted_at");

-- CreateIndex
CREATE INDEX "complaints_tenant_id_citizen_id_deleted_at_created_at_idx" ON "complaints"("tenant_id", "citizen_id", "deleted_at", "created_at" DESC);

-- CreateIndex
CREATE UNIQUE INDEX "complaints_tenant_id_reference_key" ON "complaints"("tenant_id", "reference");

-- CreateIndex
CREATE UNIQUE INDEX "complaints_tenant_id_citizen_id_idempotency_key_key" ON "complaints"("tenant_id", "citizen_id", "idempotency_key");

-- CreateIndex
CREATE INDEX "complaint_status_history_tenant_id_complaint_id_created_at_idx" ON "complaint_status_history"("tenant_id", "complaint_id", "created_at" DESC);

-- CreateIndex
CREATE INDEX "assignments_tenant_id_driver_id_status_idx" ON "assignments"("tenant_id", "driver_id", "status");

-- CreateIndex
CREATE INDEX "assignments_tenant_id_complaint_id_status_idx" ON "assignments"("tenant_id", "complaint_id", "status");

-- CreateIndex
CREATE INDEX "evidence_attachments_tenant_id_complaint_id_kind_idx" ON "evidence_attachments"("tenant_id", "complaint_id", "kind");

-- CreateIndex
CREATE UNIQUE INDEX "complaint_feedback_complaint_id_key" ON "complaint_feedback"("complaint_id");

-- CreateIndex
CREATE INDEX "complaint_feedback_tenant_id_citizen_id_idx" ON "complaint_feedback"("tenant_id", "citizen_id");

-- CreateIndex
CREATE UNIQUE INDEX "vehicle_routes_tenant_id_route_code_key" ON "vehicle_routes"("tenant_id", "route_code");

-- CreateIndex
CREATE INDEX "vehicle_route_stops_tenant_id_route_id_stop_order_idx" ON "vehicle_route_stops"("tenant_id", "route_id", "stop_order");

-- CreateIndex
CREATE UNIQUE INDEX "vehicle_route_stops_tenant_id_qr_stop_code_key" ON "vehicle_route_stops"("tenant_id", "qr_stop_code");

-- CreateIndex
CREATE UNIQUE INDEX "pinned_route_stops_tenant_id_user_id_route_id_key" ON "pinned_route_stops"("tenant_id", "user_id", "route_id");

-- CreateIndex
CREATE INDEX "event_pickup_requests_tenant_id_citizen_id_idx" ON "event_pickup_requests"("tenant_id", "citizen_id");

-- CreateIndex
CREATE INDEX "event_pickup_requests_tenant_id_assigned_driver_id_status_idx" ON "event_pickup_requests"("tenant_id", "assigned_driver_id", "status");

-- CreateIndex
CREATE UNIQUE INDEX "event_pickup_requests_tenant_id_reference_key" ON "event_pickup_requests"("tenant_id", "reference");

-- CreateIndex
CREATE INDEX "notifications_tenant_id_recipient_role_read_created_at_idx" ON "notifications"("tenant_id", "recipient_role", "read", "created_at" DESC);

-- CreateIndex
CREATE INDEX "notifications_tenant_id_recipient_user_id_read_idx" ON "notifications"("tenant_id", "recipient_user_id", "read");

-- CreateIndex
CREATE INDEX "audit_logs_tenant_id_action_created_at_idx" ON "audit_logs"("tenant_id", "action", "created_at" DESC);

-- CreateIndex
CREATE INDEX "audit_logs_tenant_id_created_at_idx" ON "audit_logs"("tenant_id", "created_at" DESC);

-- AddForeignKey
ALTER TABLE "users" ADD CONSTRAINT "users_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "refresh_sessions" ADD CONSTRAINT "refresh_sessions_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "refresh_sessions" ADD CONSTRAINT "refresh_sessions_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "wards" ADD CONSTRAINT "wards_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "areas" ADD CONSTRAINT "areas_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "areas" ADD CONSTRAINT "areas_ward_id_fkey" FOREIGN KEY ("ward_id") REFERENCES "wards"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "waste_categories" ADD CONSTRAINT "waste_categories_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "vehicles" ADD CONSTRAINT "vehicles_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "collection_schedules" ADD CONSTRAINT "collection_schedules_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "complaints" ADD CONSTRAINT "complaints_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "complaints" ADD CONSTRAINT "complaints_citizen_id_fkey" FOREIGN KEY ("citizen_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "complaints" ADD CONSTRAINT "complaints_ward_id_fkey" FOREIGN KEY ("ward_id") REFERENCES "wards"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "complaints" ADD CONSTRAINT "complaints_area_id_fkey" FOREIGN KEY ("area_id") REFERENCES "areas"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "complaints" ADD CONSTRAINT "complaints_category_id_fkey" FOREIGN KEY ("category_id") REFERENCES "waste_categories"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "complaints" ADD CONSTRAINT "complaints_assigned_driver_id_fkey" FOREIGN KEY ("assigned_driver_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "complaints" ADD CONSTRAINT "complaints_assigned_vehicle_id_fkey" FOREIGN KEY ("assigned_vehicle_id") REFERENCES "vehicles"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "complaint_status_history" ADD CONSTRAINT "complaint_status_history_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "complaint_status_history" ADD CONSTRAINT "complaint_status_history_complaint_id_fkey" FOREIGN KEY ("complaint_id") REFERENCES "complaints"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "complaint_status_history" ADD CONSTRAINT "complaint_status_history_actor_id_fkey" FOREIGN KEY ("actor_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "assignments" ADD CONSTRAINT "assignments_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "assignments" ADD CONSTRAINT "assignments_complaint_id_fkey" FOREIGN KEY ("complaint_id") REFERENCES "complaints"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "assignments" ADD CONSTRAINT "assignments_driver_id_fkey" FOREIGN KEY ("driver_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "assignments" ADD CONSTRAINT "assignments_vehicle_id_fkey" FOREIGN KEY ("vehicle_id") REFERENCES "vehicles"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "assignments" ADD CONSTRAINT "assignments_assigned_by_id_fkey" FOREIGN KEY ("assigned_by_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "evidence_attachments" ADD CONSTRAINT "evidence_attachments_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "evidence_attachments" ADD CONSTRAINT "evidence_attachments_complaint_id_fkey" FOREIGN KEY ("complaint_id") REFERENCES "complaints"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "evidence_attachments" ADD CONSTRAINT "evidence_attachments_uploaded_by_id_fkey" FOREIGN KEY ("uploaded_by_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "complaint_feedback" ADD CONSTRAINT "complaint_feedback_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "complaint_feedback" ADD CONSTRAINT "complaint_feedback_complaint_id_fkey" FOREIGN KEY ("complaint_id") REFERENCES "complaints"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "complaint_feedback" ADD CONSTRAINT "complaint_feedback_citizen_id_fkey" FOREIGN KEY ("citizen_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "vehicle_routes" ADD CONSTRAINT "vehicle_routes_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "vehicle_route_stops" ADD CONSTRAINT "vehicle_route_stops_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "vehicle_route_stops" ADD CONSTRAINT "vehicle_route_stops_route_id_fkey" FOREIGN KEY ("route_id") REFERENCES "vehicle_routes"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "pinned_route_stops" ADD CONSTRAINT "pinned_route_stops_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "pinned_route_stops" ADD CONSTRAINT "pinned_route_stops_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "pinned_route_stops" ADD CONSTRAINT "pinned_route_stops_route_id_fkey" FOREIGN KEY ("route_id") REFERENCES "vehicle_routes"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "event_pickup_requests" ADD CONSTRAINT "event_pickup_requests_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "event_pickup_requests" ADD CONSTRAINT "event_pickup_requests_citizen_id_fkey" FOREIGN KEY ("citizen_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "event_pickup_requests" ADD CONSTRAINT "event_pickup_requests_assigned_driver_id_fkey" FOREIGN KEY ("assigned_driver_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "notifications" ADD CONSTRAINT "notifications_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "notifications" ADD CONSTRAINT "notifications_recipient_user_id_fkey" FOREIGN KEY ("recipient_user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "audit_logs" ADD CONSTRAINT "audit_logs_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "audit_logs" ADD CONSTRAINT "audit_logs_actor_id_fkey" FOREIGN KEY ("actor_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;
