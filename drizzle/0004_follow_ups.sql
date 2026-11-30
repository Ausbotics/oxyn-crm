-- Adds follow-up reminders and email chains. Safe to run twice; nothing existing changes.
ALTER TABLE "emails" ADD COLUMN IF NOT EXISTS "thread_id" text;--> statement-breakpoint
ALTER TABLE "emails" ADD COLUMN IF NOT EXISTS "step" integer DEFAULT 1 NOT NULL;--> statement-breakpoint
ALTER TABLE "emails" ADD COLUMN IF NOT EXISTS "follow_up_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "emails" ADD COLUMN IF NOT EXISTS "follow_up_if" text;--> statement-breakpoint
ALTER TABLE "emails" ADD COLUMN IF NOT EXISTS "follow_up_done_at" timestamp with time zone;--> statement-breakpoint
DO $$ BEGIN
	ALTER TABLE "emails" ADD CONSTRAINT "emails_thread_id_emails_id_fk" FOREIGN KEY ("thread_id") REFERENCES "public"."emails"("id") ON DELETE set null ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;--> statement-breakpoint
DO $$ BEGIN
	ALTER TABLE "emails" ADD CONSTRAINT "emails_follow_up_if_check" CHECK ("follow_up_if" in ('always','not_opened'));
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "emails_follow_up_idx" ON "emails" USING btree ("owner_id","follow_up_at") WHERE "follow_up_at" is not null and "follow_up_done_at" is null;--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "emails_thread_idx" ON "emails" USING btree ("thread_id");
