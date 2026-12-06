-- Reminders on touchpoints (LinkedIn, call, chat). Only adds columns and an index; safe to run twice.
ALTER TABLE "lead_interactions" ADD COLUMN IF NOT EXISTS "remind_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "lead_interactions" ADD COLUMN IF NOT EXISTS "reminder_done_at" timestamp with time zone;--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "lead_interactions_remind_idx" ON "lead_interactions" USING btree ("user_id","remind_at") WHERE "remind_at" is not null and "reminder_done_at" is null;
