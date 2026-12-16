export type { EmailStatus, EmailType } from "@/domain/types";
import type { EmailStatus, EmailType } from "@/domain/types";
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
  /** Empty when the email was written outside the app. */
  subject: string;
  body: string;
};

export type NewFollowUpInput = {
  id: string;
  /** Follow-up unless given: a close ends the chain. */
  type?: "follow-up" | "close";
  token: string;
  ownerId: string;
  parentId: string;
  recipient: string;
  label: string | null;
  notes: string | null;
  followUpIf: FollowUpRule | null;
  subject: string;
  body: string;
};

export type LeadLock = {
  heldBy: string | null;
  heldAt: Date | null;
  contactedAt: Date | null;
  emailId: string | null;
  heldByName: string | null;
};

/**
 * A sent initiate whose chain is still open. A follow-up logged for it goes after the chain's latest email
 * (`tailId`, step `tailStep`).
 */
export type FollowableRecord = {
  id: string;
  name: string;
  subject: string | null;
  sentAt: Date;
  tailId: string;
  tailStep: number;
};


export type EmailListRow = {
  id: string;
  recipientEmail: string;
  recipientName: string | null;
  label: string | null;
  status: EmailStatus;
  sentAt: Date | null;
  forLead: boolean;
  step: number;
  type: EmailType;
  subject: string;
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
  type: EmailType;
  /** The email this one follows on from; empty for an initiate. */
  previousEmailId: string | null;
  subject: string;
  /** The text written in the app, without the signature; empty for an email logged from Gmail. */
  body: string;
  templateName: string | null;
  followUpAt: Date | null;
  followUpIf: FollowUpRule | null;
  followUpDoneAt: Date | null;
  repliedAt: Date | null;
  /** When an unsent email is to be sent, if it was scheduled. */
  scheduledTime: Date | null;
  createdAt: Date;
};

export type ChainStepRecord = {
  id: string;
  step: number;
  type: EmailType;
  previousEmailId: string | null;
  label: string | null;
  subject: string;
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
  /** The last email sent in the chain: a follow-up goes after it. */
  parentId: string;
  /** Its step. */
  step: number;
  /** A follow-up already written after it and not yet sent. */
  draftId: string | null;
};

export interface EmailComposer {
  create(orgId: string, n: NewEmailInput): Promise<boolean>;
  leadLock(orgId: string, by: { leadId: string | null; recipient: string }): Promise<LeadLock | null>;
  createFollowUp(orgId: string, n: NewFollowUpInput): Promise<boolean>;
  findOwnParent(orgId: string, ownerId: string, parentId: string): Promise<{ sentAt: Date | null; recipient: string; type: EmailType } | null>;
  /** Your sent initiates to this address with an open chain, newest first. */
  followableTo(orgId: string, ownerId: string, address: string): Promise<FollowableRecord[]>;
}

export interface EmailLifecycle {
  /** With `onlyDraft`, only an email still in draft is marked sent (so a second call changes nothing). */
  markSent(orgId: string, emailId: string, ownerId: string | null, opts?: { onlyDraft?: boolean }): Promise<string[]>;
  markNotSent(orgId: string, emailId: string, ownerId: string | null): Promise<string[]>;
  /** Sets or clears (null) when an unsent email is to be sent. False when it isn't an unsent email of the owner's. */
  schedule(orgId: string, emailId: string, ownerId: string | null, when: Date | null): Promise<boolean>;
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

export interface EmailReads {
  detail(orgId: string, emailId: string): Promise<EmailDetailRecord | null>;
  totals(orgId: string, ownerId: string): Promise<EmailTotalsRecord>;
  sentSince(orgId: string, ownerId: string, since: Date): Promise<{ sentAt: Date; forLead: boolean }[]>;
  list(orgId: string, ownerId: string, q: EmailListQuery): Promise<EmailListRow[]>;
}

export interface EmailRepository extends EmailComposer, EmailLifecycle, FollowUpStore, EmailReplies, EmailReads {}
