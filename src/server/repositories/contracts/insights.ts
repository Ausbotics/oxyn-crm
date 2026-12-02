/**
 * Insights storage contract: the read-only numbers behind the Insights page's lead pipeline and follow-through.
 * See contracts/core.ts for the rules every repository follows: every method takes the organization id and only
 * ever reads that organization's emails and leads.
 *
 * Like the stats contract, only what people did themselves is read: leads taken and emailed, follow-ups written,
 * sent and reminders. Nothing about what a recipient did (opens, clicks, replies) is recorded or read.
 *
 * Nothing here knows who is on the team; the service filters to active members (repos.members.listActive).
 */

/**
 * One lead taken from the lead list, and how far it got. Dates and flags only, never who the lead is.
 * A lead counts for whoever took it last (a hold that ran out and was taken again belongs to the new holder).
 */
export type LeadTakenRecord = {
  heldBy: string;
  heldAt: Date;
  /** When its email was marked sent (null: not emailed). */
  contactedAt: Date | null;
  /** A later email in the lead's chain (step 2 or more) was sent. */
  followedUp: boolean;
  /** Not followed up, and the first email's reminder is still in the future (so it isn't late yet). */
  followUpNotDue: boolean;
  /** The first email's reminder was finished with no later email written: marked "no follow-up needed". */
  reminderClosed: boolean;
};

/**
 * One follow-up reminder on a sent email that came due, and what happened next. Dates and flags only.
 * "Came due" uses the same rule as the due list (drizzle/shared/follow-up-due.ts), without the "not done" part.
 */
export type DueFollowUpRecord = {
  ownerId: string;
  /**
   * When the reminder came due. A reminder picked by hand falls at the start of the chosen day (sender's time zone);
   * an automatic one at the send time plus the sender's own gap in days.
   */
  dueAt: Date;
  /** When the next email in the chain was sent, or null when it hasn't been sent. */
  nextSentAt: Date | null;
  /** The next email in the chain exists (sent or not). */
  nextWritten: boolean;
  /** The reminder was finished: a follow-up was written, or it was marked "no follow-up needed". */
  done: boolean;
};

export interface InsightsRepository {
  /**
   * Leads taken (held) on or after `since` by any of `holderIds`, newest first, with how far each got (for the lead pipeline).
   * `now` decides whether a reminder is still in the future. At most `limit` (default 20,000). An empty `holderIds` reads nothing.
   */
  leadsTakenSince(orgId: string, opts: { since: Date; holderIds: string[]; now?: Date; limit?: number }): Promise<LeadTakenRecord[]>;

  /**
   * Follow-up reminders on sent emails of any of `ownerIds` that came due in [from, to], newest first, with what happened
   * next (for follow-through). At most `limit` (default 20,000). An empty `ownerIds` reads nothing.
   */
  followUpsDue(orgId: string, opts: { from: Date; to: Date; ownerIds: string[]; limit?: number }): Promise<DueFollowUpRecord[]>;
}
