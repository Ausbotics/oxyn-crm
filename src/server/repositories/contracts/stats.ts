export type SentEmailRecord = {
  ownerId: string;
  sentAt: Date;
  forLead: boolean;
  followUp: boolean;
};

export type OwnerSummaryRecord = {
  sent: number;
  leadEmails: number;
  sent30: number;
  leadEmails30: number;
  recentSends: Date[];
};

export type OwnerCountsRecord = { ownerId: string; sent: number; leadEmails: number };

/** Per-owner totals, counted in SQL. "Window" is [since, now), "before" is [before, since). */
export type OwnerTotalsRecord = {
  ownerId: string;
  allSent: number;
  allLeadEmails: number;
  allFollowUps: number;
  sent30: number;
  leadEmails30: number;
  followUps30: number;
  sent: number;
  leadEmails: number;
  beforeSent: number;
  beforeLeadEmails: number;
};

export type FollowThroughRecord = {
  started: number;
  followedUp1: number;
  followedUp2: number;
  followedUp3: number;
  drafted: number;
  due: number;
  upcoming: number;
};

export interface StatsRepository {
  ownerSummary(orgId: string, ownerId: string): Promise<OwnerSummaryRecord>;

  sentEmails(orgId: string, opts?: { since?: Date | null; ownerId?: string; limit?: number }): Promise<SentEmailRecord[]>;

  ownerTotals(orgId: string, at: { since: Date; before: Date; since30: Date }): Promise<OwnerTotalsRecord[]>;

  countsByOwner(orgId: string, from: Date, to?: Date | null): Promise<OwnerCountsRecord[]>;

  leadTakenTimes(orgId: string, userId: string, since: Date): Promise<Date[]>;

  followThrough(orgId: string, ownerId: string, since: Date, now: Date): Promise<FollowThroughRecord>;
}
