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
