export type { EmailStatus } from "@/domain/types";
import type { EmailStatus } from "@/domain/types";
export type FollowUpRule = "always";

export type NewEmailInput = {
  id: string;
  token: string;
  ownerId: string;
  leadId: string | null;
  recipient: string;
  label: string | null;
  notes: string | null;
  followUpIf: FollowUpRule | null;
};

export type NewFollowUpInput = {
  id: string;
  token: string;
  ownerId: string;
  parentId: string;
  recipient: string;
  label: string | null;
  notes: string | null;
  followUpIf: FollowUpRule | null;
};

export type LeadLock = {
  heldBy: string | null;
  heldAt: Date | null;
  contactedAt: Date | null;
  emailId: string | null;
  heldByName: string | null;
};

export type LastSentRecord = { id: string; step: number; name: string; subject: string | null };

export type OldLinkTarget = { url: string };

export type EmailListRow = {
  id: string;
  recipientEmail: string;
  recipientName: string | null;
  label: string | null;
  status: EmailStatus;
  sentAt: Date | null;
  forLead: boolean;
  step: number;
};

export type EmailListQuery = {
  statuses?: EmailStatus[];
  search?: string;
  limit: number;
};

export type EmailRecord = {
  id: string;
  orgId: string;
  ownerId: string;
  ownerName: string;
  token: string;
  recipientEmail: string;
  recipientName: string | null;
  label: string | null;
  status: EmailStatus;
  sentAt: Date | null;
  forLead: boolean;
  shareToken: string | null;
  notes: string | null;
  step: number;
  followUpAt: Date | null;
  followUpIf: FollowUpRule | null;
  followUpDoneAt: Date | null;
  repliedAt: Date | null;
  createdAt: Date;
};

export type ChainStepRecord = {
  id: string;
  step: number;
  label: string | null;
  status: EmailStatus;
  sentAt: Date | null;
  forLead: boolean;
};

export type EmailLeadRecord = { name: string | null; company: string | null; email: string; heldAt: Date | null; contactedAt: Date | null };

export type EmailDetailRecord = {
  email: EmailRecord;
  chain: ChainStepRecord[];
  lead: EmailLeadRecord | null;
};

export type EmailTotalsRecord = { drafts: number; sent: number; leadEmails: number };

export type DueRecord = {
  id: string;
  email: string;
  name: string | null;
  subject: string | null;
  dueAt: Date;
  step: number;
};

export interface EmailComposer {
  create(orgId: string, n: NewEmailInput): Promise<boolean>;
  leadLock(orgId: string, by: { leadId: string | null; recipient: string }): Promise<LeadLock | null>;
  createFollowUp(orgId: string, n: NewFollowUpInput): Promise<boolean>;
  findOwnParent(orgId: string, ownerId: string, parentId: string): Promise<{ sentAt: Date | null; recipient: string } | null>;
  lastSentTo(orgId: string, ownerId: string, address: string): Promise<LastSentRecord | null>;
}

export interface EmailLifecycle {
  markSent(orgId: string, emailId: string, ownerId: string | null): Promise<string[]>;
  markNotSent(orgId: string, emailId: string, ownerId: string | null): Promise<string[]>;
  delete(orgId: string, emailId: string, ownerId: string | null): Promise<boolean>;
}

export interface FollowUpStore {
  setFollowUp(orgId: string, ownerId: string, emailId: string, rule: FollowUpRule, at: Date): Promise<boolean>;
  snoozeFollowUp(orgId: string, ownerId: string, emailId: string, until: Date): Promise<boolean>;
  doneFollowUp(orgId: string, ownerId: string, emailId: string): Promise<boolean>;
  listDue(orgId: string, ownerId: string, now: Date, limit: number): Promise<DueRecord[]>;
  organizationsWithDue(now: Date): Promise<string[]>;
  onTimeFollowUps(orgId: string, ownerId: string, since: Date): Promise<Date[]>;
}

export interface EmailReplies {
  markReplied(orgId: string, emailId: string, ownerId: string | null, at: Date): Promise<{ recipient: string } | null>;
  clearReplied(orgId: string, emailId: string, ownerId: string | null): Promise<boolean>;
}

export interface OldLinkForwarding {
  findLink(token: string, position: number): Promise<OldLinkTarget | null>;
}

export interface EmailReads {
  detail(orgId: string, emailId: string): Promise<EmailDetailRecord | null>;
  totals(orgId: string, ownerId: string): Promise<EmailTotalsRecord>;
  sentSince(orgId: string, ownerId: string, since: Date): Promise<{ sentAt: Date; forLead: boolean }[]>;
  list(orgId: string, ownerId: string, q: EmailListQuery): Promise<EmailListRow[]>;
}

export interface EmailRepository extends EmailComposer, EmailLifecycle, FollowUpStore, EmailReplies, OldLinkForwarding, EmailReads {}
