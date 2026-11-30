/**
 * Stats storage contract: the numbers behind points, levels, streaks, leagues, goals, the leaderboard
 * and insights. See contracts/core.ts for the rules every repository follows: every method takes the
 * organization id and only ever counts that organization's emails and leads.
 *
 * Only what people did themselves is counted: emails marked sent, which of them were for a lead from
 * the lead list, and follow-ups. Nothing about what a recipient did is stored.
 *
 * Nothing here knows who is on the team; services filter to active members (repos.members.listActive).
 */

/** One sent email, as the stats need it: dates and flags only, never recipients or contents. */
export type SentEmailRecord = {
  ownerId: string;
  sentAt: Date;
  /** Written for a lead from the lead list (earns the lead points). */
  forLead: boolean;
  /** A follow-up: the second (or later) email of a chain. */
  followUp: boolean;
};

/** One person's all-time totals in one organization, for their points, level and stamps. */
export type OwnerSummaryRecord = {
  sent: number;
  /** Sent emails that were for a lead from the lead list. */
  leadEmails: number;
  sent30: number;
  leadEmails30: number;
  /** When each email of the last 90 days was sent, oldest first. */
  recentSends: Date[];
};

/** Emails sent, and how many of them were for a lead, by one person in a stretch of time. */
export type OwnerCountsRecord = { ownerId: string; sent: number; leadEmails: number };

export interface StatsRepository {
  /** A person's all-time totals and last-90-day send times, counting only this organization's emails. */
  ownerSummary(orgId: string, ownerId: string): Promise<OwnerSummaryRecord>;

  /**
   * Sent emails in the organization, newest first. `since` limits to emails sent on or after it,
   * `ownerId` to one person's. At most `limit` rows (default 20,000).
   */
  sentEmails(orgId: string, opts?: { since?: Date | null; ownerId?: string; limit?: number }): Promise<SentEmailRecord[]>;

  /** Per person: emails sent (and lead emails) with `sentAt` in [from, to). Only people with at least one. */
  countsByOwner(orgId: string, from: Date, to?: Date | null): Promise<OwnerCountsRecord[]>;

  /** When a person took a lead from the organization's list, since a time (for today's goals). */
  leadTakenTimes(orgId: string, userId: string, since: Date): Promise<Date[]>;
}
