import type { DraftInput, EmailDraftRecord, EmailDraftStatus } from "@/lib/email-drafts";

export type NewEmailDraft = DraftInput & { leadId: string; templateId: string | null; templateName: string | null; createdBy: string };

export interface EmailDraftRepository {
  create(orgId: string, input: NewEmailDraft): Promise<string>;
  find(orgId: string, id: string): Promise<EmailDraftRecord | null>;
  /** Newest first. */
  list(orgId: string, filter: { leadId?: string | null; status?: EmailDraftStatus | null; limit: number }): Promise<EmailDraftRecord[]>;
  countOpen(orgId: string, leadId: string): Promise<number>;
  /** Only while the draft is still a draft. */
  update(orgId: string, id: string, input: DraftInput): Promise<boolean>;
  /** Marks an open draft sent. False if it was no longer open. */
  markSent(orgId: string, id: string, userId: string): Promise<boolean>;
  /** Deletes an open draft (discarding it). Sent drafts are kept. */
  delete(orgId: string, id: string): Promise<boolean>;
}
