/**
 * Email storage contract. See contracts/core.ts for the rules every repository follows
 * (tenant data is always read and written with an organization id).
 *
 * Emails are the ones people send from their own Gmail and log here (the app never sends email and
 * records nothing about what happens after). Every method that reads or changes an email takes the
 * organization id and only ever matches emails (and leads) of that organization.
 *
 * `ownerId` arguments: when given, the email must also belong to that person (a member touching
 * their own email). When null, any email in the organization matches (an admin). The service
 * decides which one to pass; the repository only stores.
 */

export type { EmailStatus } from "@/domain/types";
import type { EmailStatus } from "@/domain/types";
/** New reminders are always "always"; "not_opened" is only in older rows. */
export type FollowUpRule = "always" | "not_opened";

/** A newly logged email (the first of a chain). Notes are stored exactly as written. */
export type NewEmailInput = {
  id: string;
  token: string;
  ownerId: string;
  /** A lead picked from the list. When empty, the typed address is matched to a lead instead. */
  leadId: string | null;
  /** Lower-case address. */
  recipient: string;
  label: string | null;
  notes: string | null;
  /** The person's own rule when automatic reminders are on (else null). markSent sets the date. */
  followUpIf: FollowUpRule | null;
};

/** The next email in a chain. */
export type NewFollowUpInput = {
  id: string;
  token: string;
  ownerId: string;
  parentId: string;
  /** Lower-case address. It must be the same as the parent's. */
  recipient: string;
  label: string | null;
  notes: string | null;
  followUpIf: FollowUpRule | null;
};

/** Who has the lead that refused a new email (for the "already emailing this lead" message). */
export type LeadLock = {
  heldBy: string | null;
  heldAt: Date | null;
  contactedAt: Date | null;
  emailId: string | null;
  heldByName: string | null;
};

export type LastSentRecord = { id: string; step: number; name: string; subject: string | null };

/** Where an old link (in an email sent before links stopped being counted) should forward to. */
export type OldLinkTarget = { url: string };

/** One row of the results list. */
export type EmailListRow = {
  id: string;
  recipientEmail: string;
  recipientName: string | null;
  label: string | null;
  status: EmailStatus;
  sentAt: Date | null;
  /** Written for a lead from the lead list (earns the lead points once sent). */
  forLead: boolean;
  step: number;
};

export type EmailListQuery = {
  /** Only these statuses (empty or missing = all). */
  statuses?: EmailStatus[];
  /** Words to look for in the address, name, subject or notes. */
  search?: string;
  limit: number;
};

/** One email, as its own page shows it. */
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
  /** Written for a lead from the lead list (earns the lead points once sent). */
  forLead: boolean;
  shareToken: string | null;
  notes: string | null;
  step: number;
  followUpAt: Date | null;
  followUpIf: FollowUpRule | null;
  followUpDoneAt: Date | null;
  /** When the sender said this person replied. Null until then. */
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

/** Everything the email page shows, or null when the email isn't in this organization. */
export type EmailDetailRecord = {
  email: EmailRecord;
  /** The whole chain this email belongs to, in step order. */
  chain: ChainStepRecord[];
  /** The lead this email was written for, if any. */
  lead: EmailLeadRecord | null;
};

/** One person's email totals (the results page). */
export type EmailTotalsRecord = { drafts: number; sent: number; leadEmails: number };

/** One due follow-up reminder. */
export type DueRecord = {
  id: string;
  email: string;
  name: string | null;
  subject: string | null;
  dueAt: Date;
  step: number;
};

/** Saving a new email or follow-up, and claiming its lead. */
export interface EmailComposer {
  /**
   * Saves a new email and claims its lead (in the same organization) in ONE statement, so two people
   * can never both email the same lead. True when saved, false when the lead refused (nothing saved).
   */
  create(orgId: string, n: NewEmailInput): Promise<boolean>;
  /** The lead that stopped `create` (picked by id, or matched by the typed address). Null when there's none. */
  leadLock(orgId: string, by: { leadId: string | null; recipient: string }): Promise<LeadLock | null>;
  /**
   * Saves the next email of a chain in ONE statement, only when the parent is this person's own, is sent,
   * goes to the same address and has no next step yet. The parent's reminder is marked done. Leads are not touched.
   */
  createFollowUp(orgId: string, n: NewFollowUpInput): Promise<boolean>;
  /** The parent email of a follow-up, when it is this person's own (to explain why a follow-up was refused). */
  findOwnParent(orgId: string, ownerId: string, parentId: string): Promise<{ sentAt: Date | null; recipient: string } | null>;
  /** The newest sent email this person wrote to this address with no follow-up yet. */
  lastSentTo(orgId: string, ownerId: string, address: string): Promise<LastSentRecord | null>;
}

/** Changing an email that exists: sent, not sent, deleted, corrected. */
export interface EmailLifecycle {
  /** Marks the email sent (and its held lead contacted) in one statement. Returns the ids changed. */
  markSent(orgId: string, emailId: string, ownerId: string | null): Promise<string[]>;
  /** Back to a draft (its lead back to held) in one statement. Returns the ids changed. */
  markNotSent(orgId: string, emailId: string, ownerId: string | null): Promise<string[]>;
  /** Deletes the email; a lead it only held is freed (one statement). True when deleted. */
  delete(orgId: string, emailId: string, ownerId: string | null): Promise<boolean>;
}

/** Follow-up reminders (always the owner's own email). */
export interface FollowUpStore {
  setFollowUp(orgId: string, ownerId: string, emailId: string, rule: FollowUpRule, at: Date): Promise<boolean>;
  snoozeFollowUp(orgId: string, ownerId: string, emailId: string, until: Date): Promise<boolean>;
  doneFollowUp(orgId: string, ownerId: string, emailId: string): Promise<boolean>;
  /** This person's reminders that are due now, the longest overdue first. */
  listDue(orgId: string, ownerId: string, now: Date, limit: number): Promise<DueRecord[]>;
  /**
   * The daily reminder job only (no signed-in person): ids of organizations, not paused, where someone has a
   * reminder due now. The job then reads each organization's list on its own, with its own id.
   */
  organizationsWithDue(now: Date): Promise<string[]>;
  /** When this person wrote follow-ups (since `since`) for a reminder that had already come due. */
  onTimeFollowUps(orgId: string, ownerId: string, since: Date): Promise<Date[]>;
}

/** "They replied": set by hand on a sent email. A reply ends the reminders of the whole chain. */
export interface EmailReplies {
  /**
   * Marks a SENT email as replied to and ends the follow-up reminders of its whole chain (the reply was the point
   * of them). Returns the address it was sent to, or null when the email isn't there, isn't sent, or isn't this person's.
   */
  markReplied(orgId: string, emailId: string, ownerId: string | null, at: Date): Promise<{ recipient: string } | null>;
  /** Takes the "replied" mark off again. Reminders that were ended stay ended. True when something changed. */
  clearReplied(orgId: string, emailId: string, ownerId: string | null): Promise<boolean>;
}

/**
 * Old links: emails sent before links stopped being counted still hold links to /c/<token>/<n>.
 * They keep forwarding to the address the sender saved. Nothing about the visit is recorded.
 */
export interface OldLinkForwarding {
  /** The saved address for this email's link number, or null when there is none. Carries only the token, so no organization id. */
  findLink(token: string, position: number): Promise<OldLinkTarget | null>;
}

/** Reading emails for pages and lists. */
export interface EmailReads {
  /** One email with everything its page shows, or null when it isn't in this organization. */
  detail(orgId: string, emailId: string): Promise<EmailDetailRecord | null>;
  /** This person's all-time totals: drafts, sent, and sent emails written for a lead. */
  totals(orgId: string, ownerId: string): Promise<EmailTotalsRecord>;
  /** This person's emails sent since `since`: when sent, and whether it was for a lead. */
  sentSince(orgId: string, ownerId: string, since: Date): Promise<{ sentAt: Date; forLead: boolean }[]>;
  /** This person's emails, newest first. */
  list(orgId: string, ownerId: string, q: EmailListQuery): Promise<EmailListRow[]>;
}

/** The whole email storage: the small interfaces together. */
export interface EmailRepository extends EmailComposer, EmailLifecycle, FollowUpStore, EmailReplies, OldLinkForwarding, EmailReads {}
