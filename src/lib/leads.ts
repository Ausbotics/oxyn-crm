/**
 * The shared contract for the team lead list. Every lead file builds on these names,
 * so the page, the actions, the CSV import/export and the Track pop-up agree.
 *
 * States (worked out from the lock columns, nothing else stored):
 *  - open:      nobody holds it, or a hold that was never sent is older than LEAD_HOLD_DAYS
 *  - held:      someone logged an email for it in the last LEAD_HOLD_DAYS and hasn't sent it
 *  - contacted: that email was marked as sent. Locked; only an admin can unlock.
 *
 * Plain code only (no database), so client components can use it too. Each organization has its own
 * list: the storage is src/server/repositories/drizzle/lead.ts, the rules src/server/services/lead.service.ts.
 */
export const LEAD_HOLD_DAYS = 2;
export const LEAD_HOLD_MS = LEAD_HOLD_DAYS * 86_400_000;
export const LEADS_PAGE_SIZE = 100;
/** Keeps a made-up ?page=99999999999999999999 from reaching the database as an impossible offset. */
export const MAX_PAGE = 100_000;
// One insert statement carries 15 values per row (organization included); Postgres allows 65,535 values in one statement (4,000 x 15 = 60,000).
export const MAX_IMPORT_ROWS = 4_000;
export const MAX_IMPORT_BYTES = 2 * 1024 * 1024;

export type LeadState = "open" | "held" | "contacted";

/**
 * After the first email, a lead moves through these stages (set by hand, or "replied" when someone marks that
 * an email got an answer). Empty means nobody has set one yet. They sit next to the state above, not instead of it.
 */
export { LEAD_STAGES, type LeadStage } from "@/domain/types";
import { LEAD_STAGES, type LeadStage } from "@/domain/types";
export const STAGE_LABEL: Record<LeadStage, string> = {
  replied: "Replied",
  interested: "Interested",
  meeting: "Meeting",
  won: "Won",
  lost: "Not interested",
};
export const isLeadStage = (v: unknown): v is LeadStage => typeof v === "string" && (LEAD_STAGES as readonly string[]).includes(v);

/**
 * The only messages the list's address (/leads?error=...) may show. The address can be typed by anyone,
 * so the page prints one of these exact sentences and nothing else.
 */
export const LEAD_NOTICE = {
  notAllowed: "Only an organization owner or admin can do that.",
  notOpen: "This lead is no longer open, so it can't be deleted.",
  lockTaken: "Someone else has this lead now, so it can't be locked for you.",
  unlockChanged: "This lead changed before it could be unlocked. Check the list and try again.",
} as const;
export const isLeadNotice = (v: unknown): v is string => typeof v === "string" && (Object.values(LEAD_NOTICE) as string[]).includes(v);

/** The editable details of a lead (what a CSV row, the Add form and the export carry). */
export const LEAD_FIELDS = [
  { key: "email", label: "Email" },
  { key: "name", label: "Name" },
  { key: "company", label: "Company" },
  { key: "title", label: "Job title" },
  { key: "phone", label: "Phone" },
  { key: "website", label: "Website" },
  { key: "city", label: "City" },
  { key: "country", label: "Country" },
  { key: "industry", label: "Industry" },
  { key: "source", label: "Source" },
  { key: "tags", label: "Tags" },
  { key: "notes", label: "Notes" },
] as const;
export type LeadField = (typeof LEAD_FIELDS)[number]["key"];
export type LeadDetails = { email: string } & Partial<Record<Exclude<LeadField, "email">, string | null>>;
/** Every detail of a lead as it is saved: the email (lower case) and the rest, empty ones null. */
export type LeadInput = { email: string } & Record<Exclude<LeadField, "email">, string | null>;

/** A lead as stored, with its state worked out. Always from one organization. */
export type LeadRecord = LeadDetails & {
  id: string;
  createdAt: Date;
  state: LeadState;
  addedBy: string | null;
  heldBy: string | null;
  heldAt: Date | null;
  contactedAt: Date | null;
  emailId: string | null;
  stage: LeadStage | null;
  stageAt: Date | null;
  /** What the deal is worth (whole units), and the day it is expected to close (YYYY-MM-DD). */
  dealValue: number | null;
  closeOn: string | null;
};

/** The viewer's own reminder that is due for this lead's address (so a contacted lead can show "Follow up"). */
export type LeadFollowUp = { emailId: string; step: number; subject: string | null };

/** One row as the Leads page shows it: names are teammates of this organization only. */
export type LeadRow = LeadRecord & {
  heldByName: string | null;
  addedByName: string | null;
  followUp: LeadFollowUp | null;
  /** Emails sent to this address plus touchpoints logged on the lead. */
  activities: number;
};

/** What the Track pop-up needs to start an email from a lead. */
export type LeadPick = {
  id: string;
  email: string;
  name: string | null;
  company: string | null;
  /** The rest are for filling in a template (optional). */
  title?: string | null;
  city?: string | null;
  country?: string | null;
  industry?: string | null;
};

/* ---------- State (the Drizzle lead repository applies the same rule in SQL) ---------- */

export function leadState(l: { heldAt: Date | null; contactedAt: Date | null }, now = Date.now()): LeadState {
  if (l.contactedAt) return "contacted";
  if (l.heldAt && now - l.heldAt.getTime() < LEAD_HOLD_MS) return "held";
  return "open";
}

/* ---------- Filters (all in the address bar; the page and the export read the same ones) ---------- */

export const LEAD_TABS = [
  { key: "all", label: "All" },
  { key: "open", label: "Open" },
  { key: "held", label: "Held" },
  { key: "contacted", label: "Contacted" },
  { key: "mine", label: "Mine" },
] as const;
export type LeadTab = (typeof LEAD_TABS)[number]["key"];

/**
 * Dropdown filters; each matches one column exactly (tag matches one tag inside `tags`).
 * "by" = the teammate who is emailing or contacted the lead, "added" = the teammate who added it.
 */
export const LEAD_FILTER_KEYS = ["company", "industry", "country", "source", "tag", "by", "added", "stage"] as const;
export type LeadFilterKey = (typeof LEAD_FILTER_KEYS)[number];

export type LeadFilters = {
  tab: LeadTab;
  q: string;
  page: number;
} & Partial<Record<LeadFilterKey, string>>;

type SP = Record<string, string | string[] | undefined> | URLSearchParams;

export function readLeadFilters(sp: SP): LeadFilters {
  const get = (k: string) => {
    const v = sp instanceof URLSearchParams ? sp.get(k) : sp[k];
    return typeof v === "string" ? v.trim().slice(0, 120) : "";
  };
  const tab = (LEAD_TABS.find((t) => t.key === get("show"))?.key ?? "all") as LeadTab;
  const out: LeadFilters = { tab, q: get("q").slice(0, 100), page: Math.min(MAX_PAGE, Math.max(1, Number.parseInt(get("page"), 10) || 1)) };
  for (const k of LEAD_FILTER_KEYS) {
    const v = get(k);
    if (v && (k !== "stage" || isLeadStage(v))) out[k] = v;
  }
  return out;
}

/** Filters back to a query string (page and tab "all" left out when default). */
export function leadFiltersQuery(f: LeadFilters, patch: Partial<Record<keyof LeadFilters | "show", string | number>> = {}): string {
  const p = new URLSearchParams();
  const merged: Record<string, string | number | undefined> = { show: f.tab === "all" ? "" : f.tab, q: f.q, page: f.page > 1 ? f.page : "" };
  for (const k of LEAD_FILTER_KEYS) merged[k] = f[k];
  Object.assign(merged, patch);
  for (const [k, v] of Object.entries(merged)) if (v !== undefined && v !== "" && v !== 1 && !(k === "show" && v === "all")) p.set(k, String(v));
  return p.toString();
}

/* ---------- Action results (the actions live in src/app/lead-actions.ts and src/app/lead-import.ts) ---------- */

export type LeadFormState = {
  error?: string;
  field?: LeadField;
  values?: Partial<Record<LeadField, string>>;
  saved?: number;
};

export type ImportState = {
  error?: string;
  added?: number;
  duplicates?: number;
  /** Row numbers (1 = first row after the header) skipped for a bad or missing email. */
  skipped?: number[];
  done?: number;
};

/** Plain-words reason the lock refused a claim, shown in the Track pop-up. */
export function lockMessage(state: LeadState, who: string | null, when: Date | null): string {
  const name = who ?? "Someone";
  if (state === "contacted") return `${name} already contacted this lead${when ? ` on ${when.toLocaleDateString("en-GB", { day: "numeric", month: "short" })}` : ""}.`;
  return `${name} is already emailing this lead. It frees up if they don't send it within ${LEAD_HOLD_DAYS} days.`;
}
