-- Campaign trackers (daily counts), personal targets and custom fields. Only adds tables; safe to run twice.
CREATE TABLE IF NOT EXISTS "campaign_metrics" (
	"id" text PRIMARY KEY NOT NULL,
	"campaign_id" text NOT NULL,
	"name" text NOT NULL,
	"unit" text,
	"baseline" integer,
	"target" integer,
	"position" integer DEFAULT 0 NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "campaign_metric_entries" (
	"id" text PRIMARY KEY NOT NULL,
	"metric_id" text NOT NULL,
	"day" date NOT NULL,
	"value" integer NOT NULL,
	"recorded_by" text,
	"recorded_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "campaign_metric_entries_day_key" UNIQUE("metric_id","day")
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "campaign_member_targets" (
	"id" text PRIMARY KEY NOT NULL,
	"campaign_id" text NOT NULL,
	"user_id" text NOT NULL,
	"kind" text NOT NULL,
	"target" integer NOT NULL,
	CONSTRAINT "campaign_member_targets_key" UNIQUE("campaign_id","user_id","kind"),
	CONSTRAINT "campaign_member_targets_target_check" CHECK ("target" > 0)
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "campaign_fields" (
	"id" text PRIMARY KEY NOT NULL,
	"campaign_id" text NOT NULL,
	"label" text NOT NULL,
	"value" text DEFAULT '' NOT NULL,
	"position" integer DEFAULT 0 NOT NULL
);
--> statement-breakpoint
DO $$ BEGIN
	ALTER TABLE "campaign_metrics" ADD CONSTRAINT "campaign_metrics_campaign_id_campaigns_id_fk" FOREIGN KEY ("campaign_id") REFERENCES "public"."campaigns"("id") ON DELETE cascade ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;
--> statement-breakpoint
DO $$ BEGIN
	ALTER TABLE "campaign_metric_entries" ADD CONSTRAINT "campaign_metric_entries_metric_id_campaign_metrics_id_fk" FOREIGN KEY ("metric_id") REFERENCES "public"."campaign_metrics"("id") ON DELETE cascade ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;
--> statement-breakpoint
DO $$ BEGIN
	ALTER TABLE "campaign_metric_entries" ADD CONSTRAINT "campaign_metric_entries_recorded_by_users_id_fk" FOREIGN KEY ("recorded_by") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;
--> statement-breakpoint
DO $$ BEGIN
	ALTER TABLE "campaign_member_targets" ADD CONSTRAINT "campaign_member_targets_campaign_id_campaigns_id_fk" FOREIGN KEY ("campaign_id") REFERENCES "public"."campaigns"("id") ON DELETE cascade ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;
--> statement-breakpoint
DO $$ BEGIN
	ALTER TABLE "campaign_member_targets" ADD CONSTRAINT "campaign_member_targets_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;
--> statement-breakpoint
DO $$ BEGIN
	ALTER TABLE "campaign_fields" ADD CONSTRAINT "campaign_fields_campaign_id_campaigns_id_fk" FOREIGN KEY ("campaign_id") REFERENCES "public"."campaigns"("id") ON DELETE cascade ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "campaign_metrics_campaign_idx" ON "campaign_metrics" USING btree ("campaign_id");
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "campaign_fields_campaign_idx" ON "campaign_fields" USING btree ("campaign_id");
