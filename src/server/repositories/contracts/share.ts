import type { EmailStatus, ShareKind } from "@/domain/types";

/**
 * Share storage contract. See contracts/core.ts for the rules every repository follows
 * (tenant data is always read and written with an organization id).
 *
 * A share is either a public link (has a token, anyone with it can read) or a note to one
 * teammate (has a recipient). Plain records only.
 */
export type ShareRecord = {
  id: string;
  orgId: string;
  createdBy: string;
  kind: ShareKind;
  targetId: string | null;
  token: string | null;
  recipientUserId: string | null;
  message: string | null;
  expiresAt: Date | null;
  revokedAt: Date | null;
  views: number;
  lastViewedAt: Date | null;
  createdAt: Date;
};

/** A share with the names the "Shared" page needs. */
export type ShareListItem = ShareRecord & {
  /** Plain-words name of the thing shared ("Email to Sam", "The leaderboard"). */
  targetLabel: string;
  creatorName: string;
  recipientName: string | null;
};

/** What the service needs to know about something before letting a person share it. */
export type ShareTargetInfo = { ownerId: string | null; label: string };

export type EmailShareData = {
  recipientEmail: string;
  recipientName: string | null;
  label: string | null;
  status: EmailStatus;
  sentAt: Date | null;
  /** Its place in a chain: 1 is the first email, 2 the first follow-up, and so on. */
  step: number;
};

/** One teammate's raw numbers for the leaderboard snapshot (the service turns them into points). */
export type LeaderboardRow = { userId: string; name: string; sent: number; leadEmails: number };

/** The public insights report: what the team did in the last `days` days. */
export type ReportData = {
  /** Emails marked sent. */
  sent: number;
  /** Sent emails that were for a lead from the lead list (leads contacted). */
  leadEmails: number;
  /** Sent follow-ups (the second or later email of a chain). */
  followUps: number;
  /** Emails sent by hour of the day (0 to 23) in the organization's time zone. */
  sentByHour: number[];
  /** Emails sent by day of the week (0 = Sunday), in the organization's time zone. */
  sentByWeekday: number[];
  timezone: string;
};

/** Public links and the shared bookkeeping every share has (create, find, switch off, count views). */
export interface ShareLinkStore {
  create(share: {
    orgId: string;
    createdBy: string;
    kind: ShareKind;
    targetId: string | null;
    token?: string | null;
    recipientUserId?: string | null;
    message?: string | null;
    expiresAt?: Date | null;
  }): Promise<ShareRecord>;
  /** Public links for one thing that are still switched on (not revoked, not expired). */
  listActivePublic(orgId: string, kind: ShareKind, targetId: string | null): Promise<ShareRecord[]>;
  /** Looked up by link, across organizations (a visitor has no organization). */
  findByToken(token: string): Promise<ShareRecord | null>;
  find(orgId: string, id: string): Promise<ShareRecord | null>;
  /** Switches the shares off. Returns how many were switched off. */
  revoke(orgId: string, ids: string[]): Promise<number>;
  /** Counts one view. */
  recordView(id: string): Promise<void>;
}

/** Notes to one teammate: the "Shared" page lists and the "was this shared with me" check. */
export interface TeammateShareStore {
  /** Everything this person shared, newest first. */
  listCreatedBy(orgId: string, userId: string, limit: number): Promise<ShareListItem[]>;
  /** Things teammates shared with this person, newest first (revoked ones left out). */
  listForRecipient(orgId: string, userId: string, limit: number): Promise<ShareListItem[]>;
  /** True when a teammate shared this thing with this person and has not stopped sharing it. */
  isSharedWith(orgId: string, userId: string, kind: ShareKind, targetId: string): Promise<boolean>;
}

/** The older per-email link (emails.share_token). */
export interface LegacyEmailShareStore {
  legacyTokenOf(orgId: string, emailId: string): Promise<string | null>;
  clearLegacyToken(orgId: string, emailId: string): Promise<void>;
  findEmailByLegacyToken(token: string): Promise<{ id: string; orgId: string } | null>;
}

/** What the service needs to check a thing, and read-only data for the public pages. */
export interface SharePublicReads {
  /** Null when the thing is not in that organization. */
  targetInfo(orgId: string, kind: ShareKind, targetId: string | null): Promise<ShareTargetInfo | null>;
  /** Never includes private notes, addresses of other people, or IP details. */
  emailData(orgId: string, emailId: string): Promise<EmailShareData | null>;
  leaderboardData(orgId: string): Promise<LeaderboardRow[]>;
  reportData(orgId: string, sinceDays: number): Promise<ReportData>;
}

export interface ShareRepository extends ShareLinkStore, TeammateShareStore, LegacyEmailShareStore, SharePublicReads {}
