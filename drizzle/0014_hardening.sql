-- Hardening: cron claim markers, webhook event ordering, touchpoint request ids, and indexes for the hot report,
-- lead list, leaderboard and pipeline queries. Only adds columns and indexes; safe to run twice.
ALTER TABLE "lead_interactions" ADD COLUMN IF NOT EXISTS "request_id" text;--> statement-breakpoint
ALTER TABLE "members" ADD COLUMN IF NOT EXISTS "last_personal_slack_on" text;--> statement-breakpoint
ALTER TABLE "organizations" ADD COLUMN IF NOT EXISTS "last_weekly_summary_week" text;--> statement-breakpoint
ALTER TABLE "organizations" ADD COLUMN IF NOT EXISTS "last_morning_post_on" text;--> statement-breakpoint
ALTER TABLE "pay_payments" ADD COLUMN IF NOT EXISTS "provider_updated_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "pay_subscriptions" ADD COLUMN IF NOT EXISTS "provider_updated_at" timestamp with time zone;--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "emails_org_recipient_idx" ON "emails" USING btree ("org_id",lower("recipient_email"));--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "emails_org_sent_idx" ON "emails" USING btree ("org_id","sent_at");--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "emails_org_replied_idx" ON "emails" USING btree ("org_id","replied_at") WHERE "emails"."replied_at" is not null;--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "lead_interactions_org_time_idx" ON "lead_interactions" USING btree ("org_id","happened_at" desc);--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "lead_interactions_org_user_idx" ON "lead_interactions" USING btree ("org_id","user_id","happened_at");--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "lead_interactions_request_key" ON "lead_interactions" USING btree ("org_id","request_id") WHERE "lead_interactions"."request_id" is not null;--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "leads_org_stage_idx" ON "leads" USING btree ("org_id","stage","stage_at") WHERE "leads"."stage_at" is not null;--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "pay_webhook_events_processed_idx" ON "pay_webhook_events" USING btree ("processed_at");