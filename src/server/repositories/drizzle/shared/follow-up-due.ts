import { and, gt, isNotNull, isNull, lte, sql, type AnyColumn, type SQL } from "drizzle-orm";
import { emails } from "@/db/schema";

/** The columns read here, so an alias of emails can be passed too. */
type EmailCols = { [K in "id" | "orgId" | "threadId" | "sentAt" | "followUpAt" | "followUpDoneAt"]: AnyColumn };

/**
 * The email holding its thread's live reminder: the thread's most recently sent email. Its follow-up time is set when
 * it is sent (sent time plus the owner's follow-up days) and moved by snooze or by hand. Emails sent before it in the
 * thread keep their own times, which no longer count: sending a follow-up changes no other email.
 */
function lastSentInThread(t: EmailCols): SQL {
  return and(
    isNotNull(t.sentAt),
    isNotNull(t.followUpAt),
    isNull(t.followUpDoneAt),
    sql`not exists (select 1 from ${emails} later_sent where later_sent.org_id = ${t.orgId} and later_sent.thread_id = ${t.threadId}
      and later_sent.sent_at is not null and (later_sent.sent_at, later_sent.id) > (${t.sentAt}, ${t.id}))`,
  )!;
}

/** A thread whose follow-up is due: its most recently sent email's reminder time has come. Pass an alias of emails to check that one. */
export function followUpDue(now: Date = new Date(), t: EmailCols = emails): SQL {
  return and(lastSentInThread(t), lte(t.followUpAt, now))!;
}

/** A thread whose follow-up is set for later. */
export function followUpUpcoming(now: Date = new Date(), t: EmailCols = emails): SQL {
  return and(lastSentInThread(t), gt(t.followUpAt, now))!;
}
