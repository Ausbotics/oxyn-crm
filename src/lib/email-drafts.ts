import type { EmailType } from "@/domain/types";
import { MERGE_FIELDS, MAX_TEMPLATE_BODY, MAX_TEMPLATE_SUBJECT } from "./templates";

/** A discarded draft is deleted, so it has no status. */
export type EmailDraftStatus = "draft" | "sent";

export const MAX_DRAFT_SUBJECT = MAX_TEMPLATE_SUBJECT;
export const MAX_DRAFT_BODY = MAX_TEMPLATE_BODY;
/** Open drafts one lead can have at once. */
export const MAX_OPEN_DRAFTS_PER_LEAD = 10;

export type EmailDraftRecord = {
  id: string;
  leadId: string;
  leadEmail: string;
  leadName: string | null;
  companyId: string | null;
  companyName: string | null;
  type: EmailType;
  /** Its place in its chain, from 1. */
  step: number;
  /** The email this one follows on from; empty for an initiate. */
  followsOn: string | null;
  templateId: string | null;
  templateName: string | null;
  subject: string;
  /** The subject taken from the notes, for an email logged from Gmail. */
  label: string | null;
  body: string;
  status: EmailDraftStatus;
  createdBy: string | null;
  authorName: string | null;
  authorEmail: string | null;
  sentAt: Date | null;
  /** When it is to be sent, if it was scheduled. */
  scheduledTime: Date | null;
  createdAt: Date;
};

export type DraftInput = { subject: string; body: string };

export function cleanDraft(raw: { subject?: unknown; body?: unknown }): { ok: true; value: DraftInput } | { ok: false; error: string } {
  const str = (v: unknown) => (typeof v === "string" ? v.replace(/\0/g, "").replace(/\r\n/g, "\n") : "");
  const subject = str(raw.subject).trim();
  const body = str(raw.body).trim();
  if (!subject && !body) return { ok: false, error: "Write a subject or some text." };
  if (subject.includes("\n")) return { ok: false, error: "The subject is one line." };
  if (subject.length > MAX_DRAFT_SUBJECT) return { ok: false, error: `Keep the subject under ${MAX_DRAFT_SUBJECT} characters.` };
  if (body.length > MAX_DRAFT_BODY) return { ok: false, error: `Keep the text under ${MAX_DRAFT_BODY.toLocaleString("en")} characters.` };
  return { ok: true, value: { subject, body } };
}

const LEFT_FIELD = /\{\{\s*[a-z_]+\s*\}\}/gi;
const LEFT_LABEL = new RegExp(`\\[(${MERGE_FIELDS.map((f) => f.label.toLowerCase()).join("|")})\\]`, "gi");

/** Merge fields a template couldn't fill ("[city]") or that were never filled ("{{company}}"). */
export function unfilled(text: string): string[] {
  return [...new Set([...(text.match(LEFT_FIELD) ?? []), ...(text.match(LEFT_LABEL) ?? [])])];
}

/** Legal forms, dropped from the end of a company name: "Acme Ltd" → "Acme". */
const LEGAL = /^(ltd|limited|llc|l\.l\.c|inc|incorporated|corp|corporation|co|company|plc|gmbh|ag|sa|sas|sarl|srl|spa|bv|nv|ab|as|oy|pty|pvt|private|llp|lp|kk|bhd|sdn)\.?$/i;
/** Generic words, dropped from the end only while something distinctive is left: "Helix Medcomms" → "Helix". */
const GENERIC = /^(group|holdings?|agency|agencies|consulting|consultancy|consultants|communications?|comms|medcomms|medical|healthcare|health|international|global|worldwide|partners|solutions|services|uk|usa|us|europe|emea|asia|apac|&|and)$/i;

/**
 * The name people use for a company in an email: no legal form, no generic tail, no bracketed or after-comma part.
 * Falls back to the full name if shortening would leave nothing.
 */
export function shortCompanyName(name: string | null | undefined): string | null {
  const full = name?.trim();
  if (!full) return null;
  const words = full.replace(/\(.*?\)/g, " ").split(",")[0].trim().split(/\s+/).filter(Boolean);
  while (words.length > 1 && LEGAL.test(words[words.length - 1].replace(/[.,]+$/, ""))) words.pop();
  while (words.length > 1 && GENERIC.test(words[words.length - 1].replace(/[.,]+$/, ""))) words.pop();
  return words.join(" ").replace(/[.,&\s]+$/, "") || full;
}

/** A first name fit for a greeting: the first word, capitalised. */
export function greetingName(name: string | null | undefined): string | null {
  const words = (name ?? "").trim().split(/\s+/);
  while (words.length > 1 && /^(dr|mr|mrs|ms|miss|mx|prof|sir|dame)\.?$/i.test(words[0])) words.shift();
  const first = words[0] ?? "";
  return /^[\p{L}][\p{L}'’-]*$/u.test(first) && first.length > 1 ? first[0].toUpperCase() + first.slice(1) : null;
}

/** Puts the lead's first name and the company's short name into {{first_name}} and {{company}} before the rest is filled. */
export function prefill(text: string, v: { firstName: string | null; company: string | null }): string {
  let out = text;
  if (v.firstName) out = out.replace(/\{\{\s*first_name\s*\}\}/gi, v.firstName);
  if (v.company) out = out.replace(/\{\{\s*company\s*\}\}/gi, v.company);
  return out;
}
