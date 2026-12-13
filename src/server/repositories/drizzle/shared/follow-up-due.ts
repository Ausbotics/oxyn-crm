import { and, eq, isNotNull, isNull, lte, type SQL } from "drizzle-orm";
import { emails } from "@/db/schema";

/** A chain whose follow-up is due: its initiate email holds the chain's next follow-up time, moved on by each follow-up sent. */
export function followUpDue(now: Date = new Date()): SQL {
  return and(
    eq(emails.type, "initiate"),
    isNotNull(emails.followUpAt),
    isNull(emails.followUpDoneAt),
    isNotNull(emails.sentAt),
    lte(emails.followUpAt, now),
  )!;
}
