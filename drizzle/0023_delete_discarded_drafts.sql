-- Discarding a draft now deletes it. Remove drafts discarded before that change, then allow only the two statuses left.
DELETE FROM "email_drafts" WHERE "status" = 'discarded';
--> statement-breakpoint
ALTER TABLE "email_drafts" DROP CONSTRAINT IF EXISTS "email_drafts_status_check";
--> statement-breakpoint
ALTER TABLE "email_drafts" ADD CONSTRAINT "email_drafts_status_check" CHECK ("status" in ('draft','sent'));
