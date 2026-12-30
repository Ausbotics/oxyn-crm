-- Where each sticky note is pinned on the todo board. A note without a row here is shown on a default grid until someone
-- moves it. Only adds a table; every step checks what is already there, so running this again changes nothing.
CREATE TABLE IF NOT EXISTS "todo_notes" (
	"org_id" text NOT NULL,
	"user_id" text NOT NULL,
	"day" date NOT NULL,
	"x" numeric(12, 3) NOT NULL,
	"y" numeric(12, 3) NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "todo_notes_pk" PRIMARY KEY("org_id","user_id","day")
);
--> statement-breakpoint
DO $$ BEGIN
	ALTER TABLE "todo_notes" ADD CONSTRAINT "todo_notes_org_id_organizations_id_fk" FOREIGN KEY ("org_id") REFERENCES "public"."organizations"("id") ON DELETE cascade ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
DO $$ BEGIN
	ALTER TABLE "todo_notes" ADD CONSTRAINT "todo_notes_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "todo_notes_user_idx" ON "todo_notes" USING btree ("user_id");
