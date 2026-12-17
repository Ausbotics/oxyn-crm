-- Access links no longer carry a lead's name to the tutorial site. Older links stored a person label made from the
-- lead's name or email ("priya-sharma-3f9a1c"); rewrite them to the opaque form the app now sends: "lead-" and the
-- first 12 letters and digits of the lead id. Audit lines for access links drop the label too. Safe to run twice.
UPDATE "lead_access_links"
SET "person" = 'lead-' || substring(regexp_replace(lower("lead_id"), '[^a-z0-9]', '', 'g') from 1 for 12)
WHERE "person" <> 'lead-' || substring(regexp_replace(lower("lead_id"), '[^a-z0-9]', '', 'g') from 1 for 12);
--> statement-breakpoint
UPDATE "audit_logs"
SET "meta" = "meta" - 'person'
WHERE "action" LIKE 'lead.access_link.%' AND "meta" ? 'person';
