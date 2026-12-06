-- History of lead stage changes for weekly reports. Backfills one event per lead that already has a stage. Safe to run twice.
CREATE TABLE IF NOT EXISTS "lead_stage_events" (
	"id" bigserial PRIMARY KEY NOT NULL,
	"org_id" text NOT NULL,
	"lead_id" text NOT NULL,
	"user_id" text,
	"from_stage" text,
	"to_stage" text,
	"at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
DO $$ BEGIN ALTER TABLE "lead_stage_events" ADD CONSTRAINT "lead_stage_events_org_id_organizations_id_fk" FOREIGN KEY ("org_id") REFERENCES "public"."organizations"("id") ON DELETE cascade ON UPDATE no action; EXCEPTION WHEN duplicate_object THEN NULL; END $$;--> statement-breakpoint
DO $$ BEGIN ALTER TABLE "lead_stage_events" ADD CONSTRAINT "lead_stage_events_lead_id_leads_id_fk" FOREIGN KEY ("lead_id") REFERENCES "public"."leads"("id") ON DELETE cascade ON UPDATE no action; EXCEPTION WHEN duplicate_object THEN NULL; END $$;--> statement-breakpoint
DO $$ BEGIN ALTER TABLE "lead_stage_events" ADD CONSTRAINT "lead_stage_events_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action; EXCEPTION WHEN duplicate_object THEN NULL; END $$;--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "lead_stage_events_org_time_idx" ON "lead_stage_events" USING btree ("org_id","at");--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "lead_stage_events_lead_idx" ON "lead_stage_events" USING btree ("lead_id","at");--> statement-breakpoint
INSERT INTO "lead_stage_events" ("org_id","lead_id","user_id","from_stage","to_stage","at")
SELECT l."org_id", l."id", l."held_by", NULL, l."stage", l."stage_at" FROM "leads" l
 WHERE l."stage" IS NOT NULL AND l."stage_at" IS NOT NULL
   AND NOT EXISTS (SELECT 1 FROM "lead_stage_events" e WHERE e."lead_id" = l."id");
