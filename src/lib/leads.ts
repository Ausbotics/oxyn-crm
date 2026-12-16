export const LEAD_HOLD_DAYS = 2;
export const LEAD_HOLD_MS = LEAD_HOLD_DAYS * 86_400_000;
export const LEADS_PAGE_SIZE = 100;
export const MAX_PAGE = 100_000;
export const MAX_IMPORT_ROWS = 4_000;
export const MAX_IMPORT_BYTES = 2 * 1024 * 1024;

export type LeadState = "open" | "held" | "contacted";

export { LEAD_STAGES, type LeadStage } from "@/domain/types";
import type { OutreachStatus } from "@/lib/outreach/status";
import { LEAD_STAGES, type LeadStage } from "@/domain/types";
export const STAGE_LABEL: Record<LeadStage, string> = {
  replied: "Replied",
  interested: "Interested",
  meeting: "Meeting",
  won: "Won",
  lost: "Not interested",
};
export const isLeadStage = (v: unknown): v is LeadStage => typeof v === "string" && (LEAD_STAGES as readonly string[]).includes(v);

export const LEAD_NOTICE = {
  notAllowed: "Only an organization owner or admin can do that.",
  notOpen: "This lead is no longer open, so it can't be deleted.",
  lockTaken: "Someone else has this lead now, so it can't be locked for you.",
  unlockChanged: "This lead changed before it could be unlocked. Check the list and try again.",
} as const;
export const isLeadNotice = (v: unknown): v is string => typeof v === "string" && (Object.values(LEAD_NOTICE) as string[]).includes(v);

export const LEAD_FIELDS = [
  { key: "email", label: "Email" },
  { key: "name", label: "Name" },
  { key: "company", label: "Company" },
  { key: "title", label: "Job title" },
  { key: "phone", label: "Phone" },
  { key: "website", label: "Website" },
  { key: "linkedin", label: "LinkedIn" },
  { key: "city", label: "City" },
  { key: "country", label: "Country" },
  { key: "industry", label: "Industry" },
  { key: "source", label: "Source" },
  { key: "tags", label: "Tags" },
  { key: "notes", label: "Notes" },
] as const;
export type LeadField = (typeof LEAD_FIELDS)[number]["key"];
export type LeadDetails = { email: string } & Partial<Record<Exclude<LeadField, "email">, string | null>>;
export type LeadInput = { email: string } & Record<Exclude<LeadField, "email">, string | null>;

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
  dealValue: number | null;
  closeOn: string | null;
  /** The linked companies row; `company` holds its name. */
  companyId?: string | null;
  /** When a user verified the lead by hand: outreach skips the profile rules for it. */
  verifiedAt?: Date | null;
  verifiedBy?: string | null;
};

export type LeadFollowUp = { emailId: string; step: number; subject: string | null };

export type LeadRow = LeadRecord & {
  heldByName: string | null;
  addedByName: string | null;
  followUp: LeadFollowUp | null;
  activities: number;
  /** Outreach status (Verified, or the profile status); left out where it wasn't worked out. */
  outreach?: OutreachStatus | null;
};

export type LeadPick = {
  id: string;
  email: string;
  name: string | null;
  company: string | null;
  title?: string | null;
  city?: string | null;
  country?: string | null;
  industry?: string | null;
};

export function leadState(l: { heldAt: Date | null; contactedAt: Date | null }, now = Date.now()): LeadState {
  if (l.contactedAt) return "contacted";
  if (l.heldAt && now - l.heldAt.getTime() < LEAD_HOLD_MS) return "held";
  return "open";
}

export const LEAD_TABS = [
  { key: "all", label: "All" },
  { key: "open", label: "Open" },
  { key: "held", label: "Held" },
  { key: "contacted", label: "Contacted" },
  { key: "mine", label: "Mine" },
] as const;
export type LeadTab = (typeof LEAD_TABS)[number]["key"];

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

export function leadFiltersQuery(f: LeadFilters, patch: Partial<Record<keyof LeadFilters | "show", string | number>> = {}): string {
  const p = new URLSearchParams();
  const merged: Record<string, string | number | undefined> = { show: f.tab === "all" ? "" : f.tab, q: f.q, page: f.page > 1 ? f.page : "" };
  for (const k of LEAD_FILTER_KEYS) merged[k] = f[k];
  Object.assign(merged, patch);
  for (const [k, v] of Object.entries(merged)) if (v !== undefined && v !== "" && v !== 1 && !(k === "show" && v === "all")) p.set(k, String(v));
  return p.toString();
}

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
  skipped?: number[];
  done?: number;
};

export function lockMessage(state: LeadState, who: string | null, when: Date | null): string {
  const name = who ?? "Someone";
  if (state === "contacted") return `${name} already contacted this lead${when ? ` on ${when.toLocaleDateString("en-GB", { day: "numeric", month: "short" })}` : ""}.`;
  return `${name} is already emailing this lead. It frees up if they don't send it within ${LEAD_HOLD_DAYS} days.`;
}
