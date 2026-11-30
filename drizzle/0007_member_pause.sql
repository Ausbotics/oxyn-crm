-- Pausing someone is now per organization (members.paused_at), not for their whole account.
-- People paused before this change stay paused in the organizations they belong to, and their account is
-- switched back on so their other organizations keep working. Safe to run twice.
ALTER TABLE "members" ADD COLUMN IF NOT EXISTS "paused_at" timestamp with time zone;--> statement-breakpoint
UPDATE "members" SET "paused_at" = now()
  FROM "users"
 WHERE "users"."id" = "members"."user_id" AND "users"."active" = false AND "members"."paused_at" IS NULL;--> statement-breakpoint
UPDATE "users" SET "active" = true
 WHERE "active" = false AND EXISTS (SELECT 1 FROM "members" m WHERE m.user_id = "users"."id");
