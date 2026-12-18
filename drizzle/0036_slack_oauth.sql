-- Where an organization's Slack link came from when it was connected with "Add to Slack": the workspace name, the
-- channel it posts to, and Slack's page for managing that link. All empty for a link pasted by hand. Only adds
-- columns, so running this again changes nothing.
ALTER TABLE "organizations" ADD COLUMN IF NOT EXISTS "slack_team_name" text;
--> statement-breakpoint
ALTER TABLE "organizations" ADD COLUMN IF NOT EXISTS "slack_channel" text;
--> statement-breakpoint
ALTER TABLE "organizations" ADD COLUMN IF NOT EXISTS "slack_config_url" text;
