import { and, eq, isNotNull, isNull, lte, or, type SQL } from "drizzle-orm";
import { emails } from "@/db/schema";

/**
 * The one definition of "this email's follow-up is due" (SQL part only, no organization or owner):
 * it has a date that has come, it isn't done and the email was sent. (Older emails with the
 * retired "only if it hasn't been opened" rule keep that rule, so a reminder that had dropped off stays off.) Add the organization and owner conditions at the call site.
 * Used by the email repository (email-parts/follow-ups.ts) and the lead repository.
 */
export function followUpDue(now: Date = new Date()): SQL {
  return and(
    isNotNull(emails.followUpAt),
    isNull(emails.followUpDoneAt),
    isNotNull(emails.sentAt),
    lte(emails.followUpAt, now),
    // The retired "if not opened" rule: only older emails have it, and their opens no longer change.
    or(eq(emails.followUpIf, "always"), isNull(emails.followUpIf), eq(emails.openCount, 0)),
  )!;
}
