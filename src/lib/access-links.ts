/** An access link to the tutorial site, as kept for a lead. */
export type AccessLinkRecord = {
  id: string;
  leadId: string;
  person: string;
  url: string;
  createdBy: string | null;
  createdByName: string | null;
  createdAt: Date;
  expiresAt: Date;
  revokedAt: Date | null;
  revokedByName: string | null;
};

export type AccessLinkStatus = "active" | "expired" | "revoked";

/** The longest a link can last: the tutorial site refuses an expiry more than 30 days after its own clock. */
export const ACCESS_LINK_MAX_HOURS = 30 * 24;
/** Taken off a full 30 days so a small clock difference with the tutorial site doesn't get the link refused. */
const MAX_MARGIN_MS = 5 * 60_000;

/** The choices offered when making a link, in hours. */
export const ACCESS_LINK_PRESETS: { hours: number; label: string }[] = [
  { hours: 6, label: "6 hours" },
  { hours: 12, label: "12 hours" },
  { hours: 24, label: "24 hours" },
  { hours: 24, label: "1 day" },
  { hours: 7 * 24, label: "7 days" },
  { hours: 30 * 24, label: "30 days" },
];

/** Why a link length can't be used, or null when it can. Whole hours from 1 to 30 days. */
export function accessLinkHoursProblem(hours: number): string | null {
  if (!Number.isInteger(hours) || hours < 1) return "Pick a length of at least 1 hour.";
  if (hours > ACCESS_LINK_MAX_HOURS) return "A link can last at most 30 days.";
  return null;
}

/** When a link of this many hours runs out, kept a few minutes inside the tutorial site's 30-day limit. */
export function accessLinkExpiry(hours: number, now: Date = new Date()): Date {
  const at = now.getTime() + hours * 3_600_000;
  return new Date(Math.min(at, now.getTime() + ACCESS_LINK_MAX_HOURS * 3_600_000 - MAX_MARGIN_MS));
}

export function accessLinkStatus(link: Pick<AccessLinkRecord, "expiresAt" | "revokedAt">, now: Date = new Date()): AccessLinkStatus {
  if (link.revokedAt) return "revoked";
  return link.expiresAt.getTime() <= now.getTime() ? "expired" : "active";
}

/**
 * The person label the tutorial site stores with a link: a slug of the lead's name (or the email's local part when
 * there's no name), cut to 25 characters, then "-" and the first 6 hex characters of the lead id. Always matches
 * ^[a-z0-9-]{1,32}$.
 */
export function accessLinkPerson(lead: { id: string; name?: string | null; email: string }): string {
  const base = lead.name?.trim() || lead.email.split("@")[0] || "";
  const slug =
    base
      .normalize("NFKD")
      .replace(/[\u0300-\u036f]/g, "")
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "")
      .slice(0, 25)
      .replace(/-+$/, "") || "lead";
  const suffix = lead.id.toLowerCase().replace(/[^a-z0-9]/g, "").slice(0, 6);
  return suffix ? `${slug}-${suffix}` : slug;
}
