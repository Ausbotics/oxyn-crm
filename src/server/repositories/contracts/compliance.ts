/** Everything stored about one person, for "download my data" (GDPR Art. 15/20, DPDP s.11). */
export type PersonalDataExport = {
  exportedAt: string;
  account: Record<string, unknown> | null;
  memberships: Record<string, unknown>[];
  emailsSent: Record<string, unknown>[];
  leadsAddedOrHeld: Record<string, unknown>[];
  leadActivity: Record<string, unknown>[];
  stageChanges: Record<string, unknown>[];
  templates: Record<string, unknown>[];
  campaignTargets: Record<string, unknown>[];
  todos: Record<string, unknown>[];
  todoReminders: Record<string, unknown>[];
  notifications: Record<string, unknown>[];
  sharesCreated: Record<string, unknown>[];
  securityLog: Record<string, unknown>[];
};

export interface PersonalDataRepository {
  exportFor(userId: string): Promise<PersonalDataExport>;
}

/** Retention periods, in days. Documented on the Privacy page; change both together. */
export const RETENTION_DAYS = {
  /** Invites and share links, counted from when they expired, were used, cancelled or turned off. */
  endedLinks: 30,
  notifications: 90,
  auditLog: 365,
  /** Only today's and this week's rows matter; older ones are kept briefly, then dropped. */
  celebrationsSeen: 30,
} as const;

export type PurgeCounts = {
  sessions: number;
  verifications: number;
  invitations: number;
  shares: number;
  notifications: number;
  auditLog: number;
  celebrationsSeen: number;
  /** Tutorial-site access links, 30 days after they expired or were revoked. */
  accessLinks: number;
};

export interface MaintenanceRepository {
  /** Delete data that is past its retention period. */
  purgeExpired(): Promise<PurgeCounts>;
  /** Encrypt/hash link tokens stored before encryption existed, a batch at a time. */
  protectLegacyTokens(batch: number): Promise<number>;
}

export type SeenCelebration = {
  kind: "streak" | "goals" | "medal";
  period: string;
};

/** Which once-per-day / once-per-week celebration animations a person has already seen. */
export interface CelebrationSeenRepository {
  /** Seen rows for this person in this org, newer than `since`. */
  recent(
    userId: string,
    orgId: string,
    since: Date,
  ): Promise<SeenCelebration[]>;
  /** Record that it played. Returns false if it was already recorded (another tab or device got there first). */
  mark(userId: string, orgId: string, seen: SeenCelebration): Promise<boolean>;
}
