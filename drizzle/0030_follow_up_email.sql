-- Each email points at the email sent after it in its chain (its follow-up or close, once sent).
ALTER TABLE "emails" ADD COLUMN IF NOT EXISTS "follow_up_email_id" text;
--> statement-breakpoint
DO $$ BEGIN
	ALTER TABLE "emails" ADD CONSTRAINT "emails_follow_up_email_id_emails_id_fk" FOREIGN KEY ("follow_up_email_id") REFERENCES "public"."emails"("id") ON DELETE set null ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "emails_follow_up_email_idx" ON "emails" USING btree ("follow_up_email_id") WHERE "emails"."follow_up_email_id" is not null;
--> statement-breakpoint
-- Fill it in for follow-ups already sent.
UPDATE "emails" p
SET "follow_up_email_id" = c."id"
FROM "emails" c
WHERE c."org_id" = p."org_id" AND c."thread_id" = p."id" AND c."sent_at" IS NOT NULL
	AND p."follow_up_email_id" IS NULL;
--> statement-breakpoint
-- The initiate email now holds its chain's next follow-up time: copy it from the latest sent email in the chain.
-- A chain closed by a close email is done. Only chains not yet moved over (the initiate's time is older than
-- the latest send) are touched, so running this again changes nothing.
WITH RECURSIVE "chain" AS (
	SELECT e."id" AS "root", e."id", e."org_id" FROM "emails" e WHERE e."thread_id" IS NULL
	UNION ALL
	SELECT c."root", e."id", e."org_id" FROM "emails" e JOIN "chain" c ON e."thread_id" = c."id" AND e."org_id" = c."org_id"
), "latest" AS (
	SELECT DISTINCT ON (c."root") c."root", e."type", e."sent_at", e."follow_up_at", e."follow_up_done_at"
	FROM "chain" c JOIN "emails" e ON e."id" = c."id"
	WHERE e."thread_id" IS NOT NULL AND e."sent_at" IS NOT NULL
	ORDER BY c."root", e."step" DESC
)
UPDATE "emails" r
SET "follow_up_at" = CASE WHEN l."type" = 'close' OR l."follow_up_at" IS NULL THEN r."follow_up_at" ELSE l."follow_up_at" END,
	"follow_up_done_at" = CASE
		WHEN l."type" = 'close' OR l."follow_up_at" IS NULL THEN coalesce(r."follow_up_done_at", l."sent_at")
		ELSE l."follow_up_done_at" END
FROM "latest" l
WHERE r."id" = l."root" AND (r."follow_up_at" IS NULL OR r."follow_up_at" < l."sent_at");
