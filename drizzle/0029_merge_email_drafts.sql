-- One table for emails. Drafts written in the app move from "email_drafts" into "emails", which gains their
-- template, subject and text plus a type (initiate, follow-up or close). "thread_id" changes meaning: it held the
-- first email of a chain and now holds the email this one follows on from. An email that another follows on from
-- can't be deleted on its own.
ALTER TABLE "emails" ADD COLUMN IF NOT EXISTS "type" text DEFAULT 'initiate' NOT NULL;
--> statement-breakpoint
ALTER TABLE "emails" ADD COLUMN IF NOT EXISTS "template_id" text;
--> statement-breakpoint
ALTER TABLE "emails" ADD COLUMN IF NOT EXISTS "template_name" text;
--> statement-breakpoint
ALTER TABLE "emails" ADD COLUMN IF NOT EXISTS "subject" text DEFAULT '' NOT NULL;
--> statement-breakpoint
ALTER TABLE "emails" ADD COLUMN IF NOT EXISTS "body" text DEFAULT '' NOT NULL;
--> statement-breakpoint
DO $$ BEGIN
	ALTER TABLE "emails" ADD CONSTRAINT "emails_template_id_email_templates_id_fk" FOREIGN KEY ("template_id") REFERENCES "public"."email_templates"("id") ON DELETE set null ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
-- Point each follow-up at the email one step before it in its chain (it pointed at the chain's first email).
-- Run again, every row already points at its parent, so nothing changes.
UPDATE "emails" e
SET "thread_id" = p."parent"
FROM (
	SELECT DISTINCT ON (c."id") c."id", par."id" AS "parent"
	FROM "emails" c
	JOIN "emails" par
		ON par."org_id" = c."org_id"
		AND par."step" = c."step" - 1
		AND (par."id" = c."thread_id" OR par."thread_id" = c."thread_id")
	WHERE c."thread_id" IS NOT NULL
	ORDER BY c."id", (par."sent_at" IS NULL), par."created_at", par."id"
) p
WHERE e."id" = p."id" AND e."thread_id" IS DISTINCT FROM p."parent";
--> statement-breakpoint
UPDATE "emails" SET "type" = 'follow-up' WHERE "thread_id" IS NOT NULL AND "type" = 'initiate';
--> statement-breakpoint
ALTER TABLE "emails" DROP CONSTRAINT IF EXISTS "emails_thread_id_emails_id_fk";
--> statement-breakpoint
ALTER TABLE "emails" ADD CONSTRAINT "emails_thread_id_emails_id_fk" FOREIGN KEY ("thread_id") REFERENCES "public"."emails"("id") ON DELETE no action ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "emails" DROP CONSTRAINT IF EXISTS "emails_type_check";
--> statement-breakpoint
ALTER TABLE "emails" ADD CONSTRAINT "emails_type_check" CHECK ("type" in ('initiate','follow-up','close'));
--> statement-breakpoint
ALTER TABLE "emails" DROP CONSTRAINT IF EXISTS "emails_type_thread_check";
--> statement-breakpoint
ALTER TABLE "emails" ADD CONSTRAINT "emails_type_thread_check" CHECK (("type" = 'initiate') = ("thread_id" is null));
--> statement-breakpoint
-- Move the drafts. Each goes to its lead's address and belongs to its author (or whoever sent it, or else the
-- organization's owner). The link token is a random hash: drafts never had one and it is never shown.
DO $$ BEGIN
	IF to_regclass('public.email_drafts') IS NOT NULL THEN
		EXECUTE $q$
			INSERT INTO "emails" ("id", "org_id", "owner_id", "token", "recipient_email", "recipient_name", "label", "status",
				"created_at", "sent_at", "type", "step", "template_id", "template_name", "subject", "body")
			SELECT d."id", d."org_id", o."owner_id",
				encode(sha256(convert_to('email-draft:' || d."id" || ':' || gen_random_uuid()::text, 'UTF8')), 'hex'),
				l."email", l."name", nullif(d."subject", ''), d."status", d."created_at", d."sent_at",
				'initiate', 1, d."template_id", d."template_name", d."subject", d."body"
			FROM "email_drafts" d
			JOIN "leads" l ON l."id" = d."lead_id" AND l."org_id" = d."org_id"
			CROSS JOIN LATERAL (
				SELECT coalesce(d."created_by", d."sent_by", (
					SELECT m."user_id" FROM "members" m
					WHERE m."organization_id" = d."org_id"
					ORDER BY (m."role" = 'owner') DESC, m."created_at"
					LIMIT 1
				)) AS "owner_id"
			) o
			WHERE o."owner_id" IS NOT NULL
			ON CONFLICT ("id") DO NOTHING
		$q$;
	END IF;
END $$;
--> statement-breakpoint
DROP TABLE IF EXISTS "email_drafts";
