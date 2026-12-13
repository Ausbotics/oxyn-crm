-- Drafts written by the agent were saved with no follow-up rule, so sending one would end its thread's reminders.
-- Give every unsent draft that isn't a close its author's rule, as a draft logged in the app gets.
-- Only drafts with no rule yet are touched, so running this again changes nothing.
UPDATE "emails" e
SET "follow_up_if" = 'always'
FROM "users" u
WHERE u."id" = e."owner_id"
	AND u."follow_up_auto" = true
	AND e."status" = 'draft'
	AND e."sent_at" IS NULL
	AND e."type" <> 'close'
	AND e."follow_up_if" IS NULL;
