import type { EmailType } from "@/domain/types";

export const EMAIL_TYPE_LABEL: Record<EmailType, string> = {
  initiate: "Initiate",
  "follow-up": "Follow-up",
  close: "Close",
};

export const EMAIL_TYPE_HELP: Record<EmailType, string> = {
  initiate: "The first email to this person",
  "follow-up": "Follows on from an earlier email",
  close: "The last email in this thread",
};

/** The subject to show: the one written in the app, else the label from the notes. */
export const subjectLine = (e: { subject?: string | null; label: string | null }): string | null => e.subject?.trim() || e.label || null;

/** Which kind of email a template starts: its Follow-up 1, 2 and 3 all write a follow-up. */
export const emailTypeOfTemplate = (templateType: string): EmailType =>
  templateType === "initiate" ? "initiate" : templateType === "close" ? "close" : "follow-up";
