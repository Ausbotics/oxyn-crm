-- Companies as their own records, linked from leads.company_id.
-- Keeps leads.company (free text) as it is; nothing is removed. Safe to run twice.
CREATE TABLE IF NOT EXISTS "companies" (
	"id" text PRIMARY KEY NOT NULL,
	"org_id" text NOT NULL,
	"name" text NOT NULL,
	"domain" text,
	"website" text,
	"industry" text,
	"size" text,
	"phone" text,
	"linkedin" text,
	"city" text,
	"country" text,
	"notes" text,
	"created_by" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "companies_name_check" CHECK (length(trim("name")) > 0),
	CONSTRAINT "companies_domain_check" CHECK ("domain" is null or "domain" = lower("domain"))
);
--> statement-breakpoint
DO $$ BEGIN
	ALTER TABLE "companies" ADD CONSTRAINT "companies_org_id_organizations_id_fk" FOREIGN KEY ("org_id") REFERENCES "public"."organizations"("id") ON DELETE cascade ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
DO $$ BEGIN
	ALTER TABLE "companies" ADD CONSTRAINT "companies_created_by_users_id_fk" FOREIGN KEY ("created_by") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "companies_org_name_key" ON "companies" USING btree ("org_id", lower("name"));
--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "companies_org_domain_key" ON "companies" USING btree ("org_id", "domain") WHERE "domain" is not null;
--> statement-breakpoint
ALTER TABLE "leads" ADD COLUMN IF NOT EXISTS "company_id" text;
--> statement-breakpoint
DO $$ BEGIN
	ALTER TABLE "leads" ADD CONSTRAINT "leads_company_id_companies_id_fk" FOREIGN KEY ("company_id") REFERENCES "public"."companies"("id") ON DELETE set null ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "leads_company_idx" ON "leads" USING btree ("org_id", "company_id") WHERE "company_id" is not null;
--> statement-breakpoint
-- Backfill 1: one company per distinct lead company name in each organization (case and spaces ignored).
-- The spelling used most often becomes the name (on a tie, "Acme" beats "ACME" and "acme"). The domain comes from the leads' website, and is
-- left empty when two different names in the same organization point at the same domain.
WITH named AS (
	SELECT
		l."org_id",
		regexp_replace(trim(l."company"), '\s+', ' ', 'g') AS name,
		lower(regexp_replace(trim(l."company"), '\s+', ' ', 'g')) AS key,
		nullif(trim(l."website"), '') AS website,
		nullif(regexp_replace(regexp_replace(lower(trim(l."website")), '^[a-z]+://', ''), '^www\.|[/:?#].*$', '', 'g'), '') AS domain,
		l."industry", l."city", l."country"
	FROM "leads" l
	WHERE nullif(trim(l."company"), '') IS NOT NULL
),
spelling AS (
	SELECT DISTINCT ON ("org_id", key) "org_id", key, name
	FROM (SELECT "org_id", key, name, count(*) AS n FROM named GROUP BY "org_id", key, name) s
	ORDER BY "org_id", key, n DESC, (name = upper(name) OR name = lower(name)), name
),
grouped AS (
	SELECT
		n."org_id", n.key,
		mode() WITHIN GROUP (ORDER BY n.domain) FILTER (WHERE n.domain ~ '^[a-z0-9.-]+\.[a-z]{2,}$') AS domain,
		mode() WITHIN GROUP (ORDER BY n.website) FILTER (WHERE n.website IS NOT NULL) AS website,
		mode() WITHIN GROUP (ORDER BY n."industry") FILTER (WHERE nullif(trim(n."industry"), '') IS NOT NULL) AS industry,
		mode() WITHIN GROUP (ORDER BY n."city") FILTER (WHERE nullif(trim(n."city"), '') IS NOT NULL) AS city,
		mode() WITHIN GROUP (ORDER BY n."country") FILTER (WHERE nullif(trim(n."country"), '') IS NOT NULL) AS country
	FROM named n
	GROUP BY n."org_id", n.key
),
deduped AS (
	SELECT g.*,
		count(*) OVER (PARTITION BY g."org_id", g.domain) AS same_domain
	FROM grouped g
)
INSERT INTO "companies" ("id", "org_id", "name", "domain", "website", "industry", "city", "country")
SELECT
	gen_random_uuid()::text, d."org_id", left(s.name, 200),
	CASE WHEN d.domain IS NOT NULL AND d.same_domain = 1
		AND NOT EXISTS (SELECT 1 FROM "companies" c WHERE c."org_id" = d."org_id" AND c."domain" = d.domain)
		THEN d.domain END,
	d.website, d.industry, d.city, d.country
FROM deduped d
JOIN spelling s ON s."org_id" = d."org_id" AND s.key = d.key
ON CONFLICT DO NOTHING;
--> statement-breakpoint
-- Backfill 2: link each lead to the company with its name.
UPDATE "leads" l
SET "company_id" = c."id"
FROM "companies" c
WHERE l."company_id" IS NULL
	AND c."org_id" = l."org_id"
	AND lower(c."name") = lower(regexp_replace(trim(l."company"), '\s+', ' ', 'g'));
