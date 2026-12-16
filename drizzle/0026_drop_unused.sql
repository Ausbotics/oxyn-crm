-- Drop columns nothing writes or reads, and two emails indexes no query uses.
DROP INDEX IF EXISTS "emails_owner_status_idx";--> statement-breakpoint
DROP INDEX IF EXISTS "emails_org_recent_idx";--> statement-breakpoint
ALTER TABLE "invitations" DROP COLUMN IF EXISTS "team_id";--> statement-breakpoint
ALTER TABLE "users" DROP COLUMN IF EXISTS "last_ip";--> statement-breakpoint
ALTER TABLE "users" DROP COLUMN IF EXISTS "last_ip_at";
