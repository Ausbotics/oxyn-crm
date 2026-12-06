import type { EmailStatus, ShareKind } from "@/domain/types";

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

export type ShareListItem = ShareRecord & {
  targetLabel: string;
  creatorName: string;
  recipientName: string | null;
};

export type ShareTargetInfo = { ownerId: string | null; label: string };

export type EmailShareData = {
  recipientEmail: string;
  recipientName: string | null;
  label: string | null;
  status: EmailStatus;
  sentAt: Date | null;
  step: number;
};

export type LeaderboardRow = {
  userId: string;
  name: string;
  sent: number;
  leadEmails: number;
};

export type ReportData = {
  sent: number;
  leadEmails: number;
  followUps: number;
  sentByHour: number[];
  sentByWeekday: number[];
  timezone: string;
};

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
  listActivePublic(
    orgId: string,
    kind: ShareKind,
    targetId: string | null,
  ): Promise<ShareRecord[]>;
  findByToken(token: string): Promise<ShareRecord | null>;
  find(orgId: string, id: string): Promise<ShareRecord | null>;
  revoke(orgId: string, ids: string[]): Promise<number>;
  recordView(id: string): Promise<void>;
}

export interface TeammateShareStore {
  listCreatedBy(
    orgId: string,
    userId: string,
    limit: number,
  ): Promise<ShareListItem[]>;
  listForRecipient(
    orgId: string,
    userId: string,
    limit: number,
  ): Promise<ShareListItem[]>;
  isSharedWith(
    orgId: string,
    userId: string,
    kind: ShareKind,
    targetId: string,
  ): Promise<boolean>;
}

export interface LegacyEmailShareStore {
  legacyTokenOf(orgId: string, emailId: string): Promise<string | null>;
  clearLegacyToken(orgId: string, emailId: string): Promise<void>;
  findEmailByLegacyToken(
    token: string,
  ): Promise<{ id: string; orgId: string } | null>;
}

export interface SharePublicReads {
  targetInfo(
    orgId: string,
    kind: ShareKind,
    targetId: string | null,
  ): Promise<ShareTargetInfo | null>;
  emailData(orgId: string, emailId: string): Promise<EmailShareData | null>;
  leaderboardData(orgId: string): Promise<LeaderboardRow[]>;
  reportData(orgId: string, sinceDays: number): Promise<ReportData>;
}

export interface ShareRepository
  extends
    ShareLinkStore,
    TeammateShareStore,
    LegacyEmailShareStore,
    SharePublicReads {}
