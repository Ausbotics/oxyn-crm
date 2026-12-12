ALTER TABLE "email_templates" ADD COLUMN IF NOT EXISTS "type" text DEFAULT 'initiate' NOT NULL;
