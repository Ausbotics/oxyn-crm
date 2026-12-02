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

/**
 * One person's chains (a first email and its follow-ups) whose first email was sent on or after a time,
 * counted by how far they went. Counts only: no recipients, no contents.
 */
export type FollowThroughRecord = {
  /** First emails sent in the window (the start of each chain). */
  started: number;
  /** Chains with a 1st, a 2nd and a 3rd (or later) follow-up marked sent. Each is part of the one before. */
  followedUp1: number;
  followedUp2: number;
  followedUp3: number;
  /** Chains with no follow-up sent yet, by where they stand at `now`: */
  /** a follow-up is written but not marked sent; */
  drafted: number;
  /** the first email's reminder date has come and it isn't done (the same rule as the Follow-ups due list); */
  due: number;
  /** a reminder is set for a later time. The rest have no reminder or it was marked done. */
  upcoming: number;
};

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

  /**
   * How far a person's chains went: their first emails sent on or after `since` (in this organization),
   * and for each, how many follow-ups were marked sent and, when none, whether one is written, due or coming up at `now`.
   * Read-only.
   */
  followThrough(orgId: string, ownerId: string, since: Date, now: Date): Promise<FollowThroughRecord>;
}
