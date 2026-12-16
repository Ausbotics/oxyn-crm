-- Services a medcom agency offers (fixed catalogue), which companies offer them (many-to-many),
-- and a log of outreach drafts for the rulebook's metrics. Only adds; safe to run twice.
CREATE TABLE IF NOT EXISTS "company_services" (
	"id" text PRIMARY KEY NOT NULL,
	"name" text NOT NULL,
	"category" text NOT NULL,
	"phrase" text NOT NULL,
	"description" text DEFAULT '' NOT NULL,
	"problems" text[] DEFAULT '{}'::text[] NOT NULL,
	"position" integer DEFAULT 0 NOT NULL,
	CONSTRAINT "company_services_name_key" UNIQUE("name")
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "company_service_links" (
	"org_id" text NOT NULL,
	"company_id" text NOT NULL,
	"service_id" text NOT NULL,
	"source_url" text,
	"evidence" text,
	"created_by" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "company_service_links_pkey" PRIMARY KEY("company_id","service_id")
);
--> statement-breakpoint
DO $$ BEGIN
	ALTER TABLE "company_service_links" ADD CONSTRAINT "company_service_links_org_id_organizations_id_fk" FOREIGN KEY ("org_id") REFERENCES "public"."organizations"("id") ON DELETE cascade ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
DO $$ BEGIN
	ALTER TABLE "company_service_links" ADD CONSTRAINT "company_service_links_company_id_companies_id_fk" FOREIGN KEY ("company_id") REFERENCES "public"."companies"("id") ON DELETE cascade ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
DO $$ BEGIN
	ALTER TABLE "company_service_links" ADD CONSTRAINT "company_service_links_service_id_company_services_id_fk" FOREIGN KEY ("service_id") REFERENCES "public"."company_services"("id") ON DELETE cascade ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
DO $$ BEGIN
	ALTER TABLE "company_service_links" ADD CONSTRAINT "company_service_links_created_by_users_id_fk" FOREIGN KEY ("created_by") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "company_service_links_service_idx" ON "company_service_links" USING btree ("org_id","service_id");
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "outreach_drafts" (
	"id" text PRIMARY KEY NOT NULL,
	"org_id" text NOT NULL,
	"lead_id" text NOT NULL,
	"company_id" text,
	"template_key" text NOT NULL,
	"step" integer NOT NULL,
	"problem" text,
	"reader" text NOT NULL,
	"voice" text NOT NULL,
	"region" text,
	"spelling" text NOT NULL,
	"subject" text,
	"body" text NOT NULL,
	"facts" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"checks" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"passed" integer NOT NULL,
	"total" integer NOT NULL,
	"ready" boolean NOT NULL,
	"created_by" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "outreach_drafts_step_check" CHECK ("step" between 1 and 3)
);
--> statement-breakpoint
DO $$ BEGIN
	ALTER TABLE "outreach_drafts" ADD CONSTRAINT "outreach_drafts_org_id_organizations_id_fk" FOREIGN KEY ("org_id") REFERENCES "public"."organizations"("id") ON DELETE cascade ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
DO $$ BEGIN
	ALTER TABLE "outreach_drafts" ADD CONSTRAINT "outreach_drafts_lead_id_leads_id_fk" FOREIGN KEY ("lead_id") REFERENCES "public"."leads"("id") ON DELETE cascade ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
DO $$ BEGIN
	ALTER TABLE "outreach_drafts" ADD CONSTRAINT "outreach_drafts_company_id_companies_id_fk" FOREIGN KEY ("company_id") REFERENCES "public"."companies"("id") ON DELETE set null ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
DO $$ BEGIN
	ALTER TABLE "outreach_drafts" ADD CONSTRAINT "outreach_drafts_created_by_users_id_fk" FOREIGN KEY ("created_by") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "outreach_drafts_lead_idx" ON "outreach_drafts" USING btree ("org_id","lead_id","created_at" desc);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "outreach_drafts_org_time_idx" ON "outreach_drafts" USING btree ("org_id","created_at" desc);
--> statement-breakpoint
-- The catalogue. problems: billing_view, pass_through, capacity, rekeying (rulebook section 3).
-- phrase is how the service reads in a sentence ("Acme runs congress work in Singapore").
INSERT INTO "company_services" ("id", "name", "category", "phrase", "description", "problems", "position") VALUES
	('congress-events', 'Congress and event management', 'Events and engagement', 'congress work', 'Symposia, satellite meetings and booths at medical congresses; venues, travel and vendors billed through.', '{pass_through}', 10),
	('advisory-boards', 'Advisory boards', 'Events and engagement', 'advisory board work', 'Running expert and KOL advisory boards, including honoraria and logistics.', '{pass_through}', 20),
	('kol-engagement', 'KOL engagement', 'Events and engagement', 'KOL engagement', 'Identifying, contracting and managing key opinion leaders and speakers.', '{pass_through,capacity}', 30),
	('patient-engagement', 'Patient engagement and advocacy', 'Events and engagement', 'patient engagement work', 'Patient advisory panels and advocacy group programmes, often with honoraria.', '{pass_through}', 40),
	('medical-education', 'Medical education (CME/CPD)', 'Education', 'medical education', 'Accredited and non-accredited education for healthcare professionals: meetings, webinars, e-learning.', '{pass_through,billing_view}', 50),
	('training', 'Medical and sales training', 'Education', 'medical training', 'Training for medical science liaisons, medical affairs and sales teams.', '{capacity}', 60),
	('publication-planning', 'Publication planning', 'Scientific communications', 'publication planning', 'Strategic publication plans, manuscripts, abstracts and posters over a product''s life.', '{capacity,billing_view}', 70),
	('medical-writing', 'Medical writing', 'Scientific communications', 'medical writing', 'Manuscripts, slide decks, reports and other scientific content, often with freelance writers.', '{capacity}', 80),
	('regulatory-writing', 'Regulatory writing', 'Scientific communications', 'regulatory writing', 'Clinical study reports, protocols and submission documents.', '{capacity}', 90),
	('scientific-platforms', 'Scientific communication platforms', 'Scientific communications', 'scientific platform work', 'Core narratives, lexicons and platform development that feed many later projects.', '{rekeying}', 100),
	('medical-information', 'Medical information', 'Scientific communications', 'medical information work', 'Standard response documents and medical information services.', '{capacity}', 110),
	('market-access', 'Market access and HEOR', 'Strategy and evidence', 'market access work', 'Value dossiers, health economics and outcomes research, payer materials.', '{billing_view}', 120),
	('real-world-evidence', 'Real-world evidence', 'Strategy and evidence', 'real-world evidence work', 'Observational studies and data analysis programmes.', '{billing_view,pass_through}', 130),
	('market-research', 'Market research and insights', 'Strategy and evidence', 'market research', 'HCP and patient research, including respondent fees and fieldwork vendors.', '{pass_through}', 140),
	('medical-affairs-consulting', 'Medical affairs consulting', 'Strategy and evidence', 'medical affairs consulting', 'Strategy, planning and launch support for medical affairs teams.', '{billing_view}', 150),
	('digital-omnichannel', 'Digital and omnichannel', 'Digital and creative', 'digital and omnichannel work', 'Websites, apps, HCP portals and multichannel campaigns.', '{rekeying}', 160),
	('creative-content', 'Healthcare creative and content', 'Digital and creative', 'creative and content work', 'Design, video, animation and promotional content for healthcare brands.', '{rekeying,capacity}', 170)
ON CONFLICT ("id") DO UPDATE SET
	"name" = excluded."name", "category" = excluded."category", "phrase" = excluded."phrase",
	"description" = excluded."description", "problems" = excluded."problems", "position" = excluded."position";
