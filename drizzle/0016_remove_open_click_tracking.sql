DROP TABLE "click_events" CASCADE;--> statement-breakpoint
DROP TABLE "open_events" CASCADE;--> statement-breakpoint
ALTER TABLE "emails" DROP CONSTRAINT "emails_status_check";--> statement-breakpoint
ALTER TABLE "emails" DROP CONSTRAINT "emails_follow_up_if_check";--> statement-breakpoint
ALTER TABLE "users" DROP CONSTRAINT "users_follow_up_if_check";--> statement-breakpoint
UPDATE "emails" SET "status" = 'sent' WHERE "status" IN ('maybe','opened','clicked');--> statement-breakpoint
UPDATE "emails" SET "follow_up_if" = 'always' WHERE "follow_up_if" = 'not_opened';--> statement-breakpoint
UPDATE "users" SET "follow_up_if" = 'always' WHERE "follow_up_if" = 'not_opened';--> statement-breakpoint
DELETE FROM "notifications" WHERE "kind" IN ('open','click');--> statement-breakpoint
ALTER TABLE "users" ALTER COLUMN "follow_up_if" SET DEFAULT 'always';--> statement-breakpoint
ALTER TABLE "emails" DROP COLUMN "first_open_at";--> statement-breakpoint
ALTER TABLE "emails" DROP COLUMN "last_open_at";--> statement-breakpoint
ALTER TABLE "emails" DROP COLUMN "open_count";--> statement-breakpoint
ALTER TABLE "emails" DROP COLUMN "maybe_count";--> statement-breakpoint
ALTER TABLE "emails" DROP COLUMN "click_count";--> statement-breakpoint
ALTER TABLE "emails" ADD CONSTRAINT "emails_status_check" CHECK ("emails"."status" in ('draft','sent'));--> statement-breakpoint
ALTER TABLE "emails" ADD CONSTRAINT "emails_follow_up_if_check" CHECK ("emails"."follow_up_if" in ('always'));--> statement-breakpoint
ALTER TABLE "users" ADD CONSTRAINT "users_follow_up_if_check" CHECK ("users"."follow_up_if" in ('always'));