-- Which daily/weekly celebration animations a person has already seen, so each plays once per period
-- on every device. Safe to run twice.
CREATE TABLE IF NOT EXISTS "celebrations_seen" (
	"user_id" text NOT NULL,
	"org_id" text NOT NULL,
	"kind" text NOT NULL,
	"period" date NOT NULL,
	"seen_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "celebrations_seen_pk" PRIMARY KEY("user_id","org_id","kind","period"),
	CONSTRAINT "celebrations_seen_kind_check" CHECK ("celebrations_seen"."kind" in ('streak','goals','medal'))
);
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "celebrations_seen" ADD CONSTRAINT "celebrations_seen_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "celebrations_seen" ADD CONSTRAINT "celebrations_seen_org_id_organizations_id_fk" FOREIGN KEY ("org_id") REFERENCES "public"."organizations"("id") ON DELETE cascade ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "celebrations_seen_at_idx" ON "celebrations_seen" USING btree ("seen_at");
