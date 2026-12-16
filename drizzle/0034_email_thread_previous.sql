-- Emails now carry two links:
--   previous_email_id: the email this one follows up on (what thread_id used to hold), empty for an initiate.
--   thread_id:         the thread it belongs to, the id of its initiate (an initiate's own id).
-- Sending a follow-up no longer changes the email before it, so follow_up_email_id goes. Each email keeps its own
-- follow-up reminder, and the thread's live one is on its most recently sent email.
-- Every step checks what is already there, so running this again changes nothing.

-- 1. The old thread_id becomes previous_email_id.
DO $$ BEGIN
	IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'emails' AND column_name = 'previous_email_id') THEN
		ALTER TABLE "emails" RENAME COLUMN "thread_id" TO "previous_email_id";
	END IF;
	IF EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'emails_thread_id_emails_id_fk')
		AND NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'emails_previous_email_id_emails_id_fk') THEN
		ALTER TABLE "emails" RENAME CONSTRAINT "emails_thread_id_emails_id_fk" TO "emails_previous_email_id_emails_id_fk";
	END IF;
	IF EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'emails_type_thread_check')
		AND NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'emails_type_previous_check') THEN
		ALTER TABLE "emails" RENAME CONSTRAINT "emails_type_thread_check" TO "emails_type_previous_check";
	END IF;
END $$;
--> statement-breakpoint
ALTER INDEX IF EXISTS "emails_thread_idx" RENAME TO "emails_previous_email_idx";
--> statement-breakpoint
-- 2. thread_id: the initiate at the top of each email's chain.
ALTER TABLE "emails" ADD COLUMN IF NOT EXISTS "thread_id" text;
--> statement-breakpoint
WITH RECURSIVE "up" AS (
	SELECT e."id", e."id" AS "root" FROM "emails" e WHERE e."previous_email_id" IS NULL
	UNION ALL
	SELECT e."id", u."root" FROM "emails" e JOIN "up" u ON e."previous_email_id" = u."id"
)
UPDATE "emails" e SET "thread_id" = u."root" FROM "up" u WHERE e."id" = u."id" AND e."thread_id" IS NULL;
--> statement-breakpoint
ALTER TABLE "emails" ALTER COLUMN "thread_id" SET NOT NULL;
--> statement-breakpoint
DO $$ BEGIN
	ALTER TABLE "emails" ADD CONSTRAINT "emails_thread_id_emails_id_fk" FOREIGN KEY ("thread_id") REFERENCES "public"."emails"("id") ON DELETE no action ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
DO $$ BEGIN
	ALTER TABLE "emails" ADD CONSTRAINT "emails_type_thread_check" CHECK (("emails"."type" = 'initiate') = ("emails"."thread_id" = "emails"."id"));
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "emails_thread_idx" ON "emails" USING btree ("thread_id", "sent_at");
--> statement-breakpoint
-- 3. Until now a followed-up thread's live reminder was held on its initiate (follow_up_email_id set). Move it to the
-- thread's most recently sent email (unless that is a close, which takes no reminder), then give the initiate back its
-- own reminder: sent time plus its owner's follow-up days, finished when its follow-up was sent.
-- Runs only while follow_up_email_id is still there, and drops it at the end.
DO $$ BEGIN
	IF EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'emails' AND column_name = 'follow_up_email_id') THEN
		WITH "latest" AS (
			SELECT DISTINCT ON (e."thread_id") e."thread_id", e."id", e."type"
			FROM "emails" e
			WHERE e."sent_at" IS NOT NULL AND e."thread_id" <> e."id"
			ORDER BY e."thread_id", e."sent_at" DESC, e."id" DESC
		)
		UPDATE "emails" t
		SET "follow_up_at" = r."follow_up_at",
			"follow_up_done_at" = r."follow_up_done_at",
			"follow_up_if" = coalesce(t."follow_up_if", r."follow_up_if")
		FROM "latest" l, "emails" r
		WHERE t."id" = l."id" AND r."id" = l."thread_id" AND l."type" <> 'close'
			AND r."follow_up_email_id" IS NOT NULL AND r."follow_up_at" IS NOT NULL;

		UPDATE "emails" r
		SET "follow_up_at" = CASE WHEN r."follow_up_if" IS NULL THEN r."follow_up_at" ELSE r."sent_at" + u."follow_up_days" * interval '1 day' END,
			"follow_up_done_at" = c."sent_at"
		FROM "emails" c, "users" u
		WHERE c."id" = r."follow_up_email_id" AND u."id" = r."owner_id"
			AND r."thread_id" = r."id" AND r."sent_at" IS NOT NULL AND c."sent_at" IS NOT NULL;

		ALTER TABLE "emails" DROP COLUMN "follow_up_email_id";
	END IF;
END $$;
