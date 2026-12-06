export type LeadTakenRecord = {
  heldBy: string;
  heldAt: Date;
  contactedAt: Date | null;
  followedUp: boolean;
  followUpNotDue: boolean;
  reminderClosed: boolean;
};

export type DueFollowUpRecord = {
  ownerId: string;
  dueAt: Date;
  nextSentAt: Date | null;
  nextWritten: boolean;
  done: boolean;
};

export interface InsightsRepository {
  leadsTakenSince(orgId: string, opts: { since: Date; holderIds: string[]; now?: Date; limit?: number }): Promise<LeadTakenRecord[]>;

  followUpsDue(orgId: string, opts: { from: Date; to: Date; ownerIds: string[]; limit?: number }): Promise<DueFollowUpRecord[]>;
}
