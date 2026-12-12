-- Security and compliance hardening. Safe to run twice; nothing here deletes data.
-- 1. Audit logs and billing records outlive the organization (no cascade delete).
ALTER TABLE "audit_logs" DROP CONSTRAINT IF EXISTS "audit_logs_org_id_organizations_id_fk";--> statement-breakpoint
ALTER TABLE "pay_customers" DROP CONSTRAINT IF EXISTS "pay_customers_org_id_organizations_id_fk";--> statement-breakpoint
ALTER TABLE "pay_payments" DROP CONSTRAINT IF EXISTS "pay_payments_org_id_organizations_id_fk";--> statement-breakpoint
ALTER TABLE "pay_refunds" DROP CONSTRAINT IF EXISTS "pay_refunds_org_id_organizations_id_fk";--> statement-breakpoint
ALTER TABLE "pay_subscriptions" DROP CONSTRAINT IF EXISTS "pay_subscriptions_org_id_organizations_id_fk";--> statement-breakpoint
-- 2. Where an audited action came from.
ALTER TABLE "audit_logs" ADD COLUMN IF NOT EXISTS "ip" text;--> statement-breakpoint
ALTER TABLE "audit_logs" ADD COLUMN IF NOT EXISTS "user_agent" text;--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "audit_logs_created_idx" ON "audit_logs" USING btree ("created_at");--> statement-breakpoint
-- 3. Terms acceptance.
ALTER TABLE "users" ADD COLUMN IF NOT EXISTS "terms_accepted_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "users" ADD COLUMN IF NOT EXISTS "terms_version" text;--> statement-breakpoint
-- 4. Link tokens are looked up by SHA-256 hash. Existing links keep working: their hashes are filled in here,
--    and the app encrypts the remaining plain tokens in place (daily maintenance job).
ALTER TABLE "shares" ADD COLUMN IF NOT EXISTS "token_hash" text;--> statement-breakpoint
UPDATE "shares" SET "token_hash" = encode(sha256(convert_to("token", 'UTF8')), 'hex')
  WHERE "token" IS NOT NULL AND "token_hash" IS NULL AND "token" NOT LIKE 'enc:%';--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "shares" ADD CONSTRAINT "shares_token_hash_unique" UNIQUE("token_hash");
EXCEPTION WHEN duplicate_object OR duplicate_table THEN NULL;
END $$;--> statement-breakpoint
ALTER TABLE "emails" ADD COLUMN IF NOT EXISTS "share_token_hash" text;--> statement-breakpoint
UPDATE "emails" SET "share_token_hash" = encode(sha256(convert_to("share_token", 'UTF8')), 'hex')
  WHERE "share_token" IS NOT NULL AND "share_token_hash" IS NULL AND "share_token" NOT LIKE 'enc:%';--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "emails_share_hash_idx" ON "emails" USING btree ("share_token_hash") WHERE "emails"."share_token_hash" is not null;--> statement-breakpoint
ALTER TABLE "invitations" ADD COLUMN IF NOT EXISTS "token_hash" text;--> statement-breakpoint
ALTER TABLE "invitations" ADD COLUMN IF NOT EXISTS "token_sealed" text;--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "invitations" ADD CONSTRAINT "invitations_token_hash_unique" UNIQUE("token_hash");
EXCEPTION WHEN duplicate_object OR duplicate_table THEN NULL;
END $$;
