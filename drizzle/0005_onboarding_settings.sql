-- Adds first-time setup and each person's own follow-up settings. Safe to run twice; nothing existing changes.
ALTER TABLE "users" ADD COLUMN IF NOT EXISTS "onboarded_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "users" ADD COLUMN IF NOT EXISTS "follow_up_auto" boolean DEFAULT true NOT NULL;--> statement-breakpoint
ALTER TABLE "users" ADD COLUMN IF NOT EXISTS "follow_up_days" integer DEFAULT 3 NOT NULL;--> statement-breakpoint
ALTER TABLE "users" ADD COLUMN IF NOT EXISTS "follow_up_if" text DEFAULT 'not_opened' NOT NULL;--> statement-breakpoint
ALTER TABLE "users" ADD COLUMN IF NOT EXISTS "daily_goal" integer DEFAULT 3 NOT NULL;--> statement-breakpoint
DO $$ BEGIN
	ALTER TABLE "users" ADD CONSTRAINT "users_follow_up_days_check" CHECK ("follow_up_days" between 1 and 30);
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;--> statement-breakpoint
DO $$ BEGIN
	ALTER TABLE "users" ADD CONSTRAINT "users_follow_up_if_check" CHECK ("follow_up_if" in ('always','not_opened'));
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;--> statement-breakpoint
DO $$ BEGIN
	ALTER TABLE "users" ADD CONSTRAINT "users_daily_goal_check" CHECK ("daily_goal" between 1 and 20);
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;
