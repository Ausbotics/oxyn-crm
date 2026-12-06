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

  countsByOwner(orgId: string, from: Date, to?: Date | null): Promise<OwnerCountsRecord[]>;

  leadTakenTimes(orgId: string, userId: string, since: Date): Promise<Date[]>;

  followThrough(orgId: string, ownerId: string, since: Date, now: Date): Promise<FollowThroughRecord>;
}
