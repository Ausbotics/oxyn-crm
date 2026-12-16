import type { EmailType } from "@/domain/types";
import type { DraftInput, EmailDraftRecord, EmailDraftStatus } from "@/lib/email-drafts";
import type { FollowUpRule } from "./email";

/** The sent email a new follow-up or close follows on from, and which of the two the new one is. */
export type FollowsOn = { id: string; step: number; type: Exclude<EmailType, "initiate"> };

export type NewEmailDraft = DraftInput & {
  leadId: string;
  templateId: string | null;
  templateName: string | null;
  createdBy: string;
  /** Empty for an initiate. */
  followsOn: FollowsOn | null;
  /** Whether a follow-up reminder is set once it is sent: the author's setting, and never for a close. */
  followUpIf: FollowUpRule | null;
};

/** The newest sent email to a lead, and whether an email (sent or not) already follows on from it. */
export type ChainEnd = { id: string; step: number; type: EmailType; hasNext: boolean };

export interface EmailDraftRepository {
  /** The new email's id, or null if the lead is gone. */
  create(orgId: string, input: NewEmailDraft): Promise<string | null>;
  find(orgId: string, id: string): Promise<EmailDraftRecord | null>;
  /** Newest first; with dueBy, only unsent emails scheduled for then or earlier, soonest first. */
  list(orgId: string, filter: { leadId?: string | null; status?: EmailDraftStatus | null; dueBy?: Date | null; limit: number }): Promise<EmailDraftRecord[]>;
  countOpen(orgId: string, leadId: string): Promise<number>;
  /** The newest sent email to the lead. */
  chainEnd(orgId: string, leadId: string): Promise<ChainEnd | null>;
  /** Only while the draft is still a draft. */
  update(orgId: string, id: string, input: DraftInput): Promise<boolean>;
  /** Deletes an open draft (discarding it). Sent emails, and ones another follows on from, are kept. */
  delete(orgId: string, id: string): Promise<boolean>;
}
