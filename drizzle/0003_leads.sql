-- Adds the team's shared lead list. Safe to run twice; nothing existing changes.
CREATE TABLE IF NOT EXISTS "leads" (
	"id" text PRIMARY KEY NOT NULL,
	"email" text NOT NULL,
	"name" text,
	"company" text,
	"title" text,
	"phone" text,
	"website" text,
	"city" text,
	"country" text,
	"industry" text,
	"source" text,
	"tags" text,
	"notes" text,
	"added_by" text CONSTRAINT "leads_added_by_users_id_fk" REFERENCES "public"."users"("id") ON DELETE set null,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"held_by" text CONSTRAINT "leads_held_by_users_id_fk" REFERENCES "public"."users"("id") ON DELETE set null,
	"held_at" timestamp with time zone,
	"email_id" text CONSTRAINT "leads_email_id_emails_id_fk" REFERENCES "public"."emails"("id") ON DELETE set null,
	"contacted_at" timestamp with time zone,
	CONSTRAINT "leads_contacted_needs_hold" CHECK ("contacted_at" is null or "held_at" is not null)
);--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "leads_email_key" ON "leads" USING btree (lower("email"));--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "leads_state_idx" ON "leads" USING btree ("contacted_at","held_at");--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "leads_recent_idx" ON "leads" USING btree ("created_at" desc);--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "leads_email_id_idx" ON "leads" USING btree ("email_id");
