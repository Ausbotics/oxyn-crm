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

/** Link lifetime, in whole hours. The tutorial site enforces the same bounds and refuses anything else. */
export const LINK_HOURS_DEFAULT = 24;
export const LINK_HOURS_MAX = 168;
export const LINK_HOURS_PRESETS: readonly number[] = [24, 48, 72, 168];

export function isValidLinkHours(hours: unknown): hours is number {
  return typeof hours === "number" && Number.isInteger(hours) && hours >= 1 && hours <= LINK_HOURS_MAX;
}

/** "1 hour", "36 hours", "2 days", "7 days". */
export function formatLinkHours(hours: number): string {
  if (hours % 24 === 0) return hours === 24 ? "24 hours" : `${hours / 24} days`;
  return hours === 1 ? "1 hour" : `${hours} hours`;
}

/** The lifetime a link was made with, from its stored start and expiry. */
export function linkHours(link: Pick<AccessLinkRecord, "createdAt" | "expiresAt">): number {
  return Math.max(1, Math.round((link.expiresAt.getTime() - link.createdAt.getTime()) / 3_600_000));
}

export function accessLinkStatus(link: Pick<AccessLinkRecord, "expiresAt" | "revokedAt">, now: Date = new Date()): AccessLinkStatus {
  if (link.revokedAt) return "revoked";
  return link.expiresAt.getTime() <= now.getTime() ? "expired" : "active";
}

/**
 * The person label the tutorial site stores with a link, and puts in the visitor's access cookie. It is deliberately
 * opaque: "lead-" and the first 12 letters and digits of the lead id. No name or email leaves OxynCRM, so the tutorial
 * site (and the cookie) holds nothing that identifies the person without OxynCRM's own records. Always matches
 * ^[a-z0-9-]{1,32}$. Migration 0038 rewrites older labels the same way.
 */
export function accessLinkPerson(lead: { id: string }): string {
  const ref = lead.id.toLowerCase().replace(/[^a-z0-9]/g, "").slice(0, 12);
  return ref ? `lead-${ref}` : "lead";
}
