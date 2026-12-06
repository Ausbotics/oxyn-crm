import { and, isNotNull, isNull, lte, type SQL } from "drizzle-orm";
import { emails } from "@/db/schema";

export function followUpDue(now: Date = new Date()): SQL {
  return and(
    isNotNull(emails.followUpAt),
    isNull(emails.followUpDoneAt),
    isNotNull(emails.sentAt),
    lte(emails.followUpAt, now),
  )!;
}
