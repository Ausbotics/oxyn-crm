-- Todos for the pin board (one sticky note per person per day) and each member's email reminder choice.
-- Only adds tables; every step checks what is already there, so running this again changes nothing.
CREATE TABLE IF NOT EXISTS "todo_reminder_prefs" (
	"org_id" text NOT NULL,
	"user_id" text NOT NULL,
	"enabled" boolean DEFAULT true NOT NULL,
	"every" integer DEFAULT 1 NOT NULL,
	"unit" text DEFAULT 'days' NOT NULL,
	"next_at" timestamp with time zone,
	"last_sent_at" timestamp with time zone,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "todo_reminder_prefs_pk" PRIMARY KEY("org_id","user_id"),
	CONSTRAINT "todo_reminder_prefs_every_check" CHECK ("todo_reminder_prefs"."every" between 1 and 99),
	CONSTRAINT "todo_reminder_prefs_unit_check" CHECK ("todo_reminder_prefs"."unit" in ('hours','days','weeks','months'))
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "todos" (
	"id" text PRIMARY KEY NOT NULL,
	"org_id" text NOT NULL,
	"user_id" text NOT NULL,
	"created_by" text,
	"day" date NOT NULL,
	"title" text NOT NULL,
	"completed" boolean DEFAULT false NOT NULL,
	"completed_at" timestamp with time zone,
	"archived_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
DO $$ BEGIN
	ALTER TABLE "todo_reminder_prefs" ADD CONSTRAINT "todo_reminder_prefs_org_id_organizations_id_fk" FOREIGN KEY ("org_id") REFERENCES "public"."organizations"("id") ON DELETE cascade ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
DO $$ BEGIN
	ALTER TABLE "todo_reminder_prefs" ADD CONSTRAINT "todo_reminder_prefs_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
DO $$ BEGIN
	ALTER TABLE "todos" ADD CONSTRAINT "todos_org_id_organizations_id_fk" FOREIGN KEY ("org_id") REFERENCES "public"."organizations"("id") ON DELETE cascade ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
DO $$ BEGIN
	ALTER TABLE "todos" ADD CONSTRAINT "todos_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
DO $$ BEGIN
	ALTER TABLE "todos" ADD CONSTRAINT "todos_created_by_users_id_fk" FOREIGN KEY ("created_by") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "todo_reminder_prefs_user_idx" ON "todo_reminder_prefs" USING btree ("user_id");--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "todos_board_idx" ON "todos" USING btree ("org_id","day") WHERE "todos"."archived_at" is null;--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "todos_pending_idx" ON "todos" USING btree ("org_id","user_id","day") WHERE "todos"."archived_at" is null and not "todos"."completed";--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "todos_user_idx" ON "todos" USING btree ("user_id");
