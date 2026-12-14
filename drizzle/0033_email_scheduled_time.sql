-- When a draft is to be sent, if not straight away. Follow-up fields are only filled once it is marked sent.
ALTER TABLE "emails" ADD COLUMN IF NOT EXISTS "scheduled_time" timestamp with time zone;--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "emails_org_scheduled_idx" ON "emails" USING btree ("org_id","scheduled_time") WHERE "emails"."scheduled_time" is not null and "emails"."sent_at" is null;
