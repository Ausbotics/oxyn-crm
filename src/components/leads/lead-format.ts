import { LEAD_HOLD_MS, leadFiltersQuery, type LeadFilters } from "@/lib/leads";

const HUES = ["a-c-blue", "a-c-pink", "a-c-teal", "a-c-orange", "a-c-purple", "a-c-red", "a-c-green"];

/** A steady colour for each lead, picked from its id so it never changes between visits. */
export function hue(id: string): string {
  let h = 0;
  for (let i = 0; i < id.length; i++) h = (h * 31 + id.charCodeAt(i)) >>> 0;
  return HUES[h % HUES.length];
}

export function leftMs(heldAt: Date | null): number {
  return heldAt ? heldAt.getTime() + LEAD_HOLD_MS - Date.now() : 0;
}

/** "3 hours", "2 days 4 hours": a stretch of time in plain words (rounded up to the hour). Use holdLeft for a hold. */
export function span(ms: number): string {
  if (ms <= 3_600_000) return "less than an hour";
  const hours = Math.ceil(ms / 3_600_000);
  if (hours < 24) return `${hours} ${hours === 1 ? "hour" : "hours"}`;
  const days = Math.floor(hours / 24);
  const rest = hours - days * 24;
  const d = `${days} ${days === 1 ? "day" : "days"}`;
  return rest ? `${d} ${rest} ${rest === 1 ? "hour" : "hours"}` : d;
}

/**
 * How long a hold has left, the one way every place says it: "3 hours left". A hold that has run out
 * (the page was left open past the end) says so, instead of "less than an hour left".
 */
export function holdLeft(heldAt: Date | null): string {
  const ms = leftMs(heldAt);
  return ms <= 0 ? "Hold ended" : `${span(ms)} left`;
}

export const nf = (n: number) => n.toLocaleString("en-GB");

/** A /leads address for the current filters with some of them changed. */
export function leadsHref(f: LeadFilters, patch: Parameters<typeof leadFiltersQuery>[1] = {}): string {
  const s = leadFiltersQuery(f, patch);
  return s ? `/leads?${s}` : "/leads";
}

export const splitTags = (s: string) => s.split(",").map((t) => t.trim()).filter(Boolean);

/** "priya.sharma@acme.com" -> "Priya Sharma". Only when it clearly looks like a first and last name. */
export function nameFromEmail(email: string): string {
  const local = email.split("@")[0] ?? "";
  const parts = local.split(/[._-]/);
  if (parts.length < 2 || parts.length > 3 || !email.includes("@")) return "";
  if (!parts.every((p) => /^[a-z]{2,}$/i.test(p))) return "";
  return parts.map((p) => p[0].toUpperCase() + p.slice(1).toLowerCase()).join(" ");
}

/** "https://www.acme.com/" -> "acme.com", for showing. */
export function tidySite(s: string): string {
  return s.trim().replace(/^https?:\/\//i, "").replace(/^www\./i, "").replace(/\/+$/, "");
}

export function initialsOf(name: string, email: string): string {
  const words = (name.trim() || email.split("@")[0] || "").split(/[\s._-]+/).filter(Boolean);
  const letters = words.length > 1 ? words[0][0] + words[words.length - 1][0] : (words[0] ?? "").slice(0, 2);
  return letters.toUpperCase() || "?";
}
