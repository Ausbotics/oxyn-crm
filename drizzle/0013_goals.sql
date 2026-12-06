-- Weekly goals per organization (the default) and per person (their own numbers). Only adds columns; safe to run twice.
ALTER TABLE "members" ADD COLUMN IF NOT EXISTS "goal_activities" integer;--> statement-breakpoint
ALTER TABLE "members" ADD COLUMN IF NOT EXISTS "goal_meetings" integer;--> statement-breakpoint
ALTER TABLE "organizations" ADD COLUMN IF NOT EXISTS "goal_activities" integer;--> statement-breakpoint
ALTER TABLE "organizations" ADD COLUMN IF NOT EXISTS "goal_meetings" integer;
