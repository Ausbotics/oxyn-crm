import { and, eq, inArray } from "drizzle-orm";
import type { Db } from "@/db";
import { emails, leads, type ShareKind } from "@/db/schema";
import type { ShareTargetInfo } from "../contracts/share";

/**
 * What the storage knows about each kind of shareable thing. A kind is either one fixed thing (the
 * leaderboard) with a fixed name, or a row looked up by id. Adding a kind means adding one entry here.
 */
type KindStore =
  | { fixed: { label: string } }
  | {
      /** The thing, for the "may I share this" check. Null when it is not in that organization. */
      find(db: Db, orgId: string, targetId: string): Promise<ShareTargetInfo | null>;
      /** Plain-words names for many things at once (the Shared page), keyed by id. */
      labels(db: Db, orgId: string, ids: string[]): Promise<Map<string, string>>;
    };

export const SHARE_KIND_STORES: Record<ShareKind, KindStore> = {
  leaderboard: { fixed: { label: "The leaderboard" } },
  report: { fixed: { label: "The insights report" } },
  email: {
    async find(db, orgId, targetId) {
      const [e] = await db
        .select({ ownerId: emails.ownerId, to: emails.recipientEmail, name: emails.recipientName })
        .from(emails)
        .where(and(eq(emails.orgId, orgId), eq(emails.id, targetId)))
        .limit(1);
      return e ? { ownerId: e.ownerId, label: `Email to ${e.name || e.to}` } : null;
    },
    async labels(db, orgId, ids) {
      const rows = await db
        .select({ id: emails.id, to: emails.recipientEmail, name: emails.recipientName, label: emails.label })
        .from(emails)
        .where(and(eq(emails.orgId, orgId), inArray(emails.id, ids)));
      return new Map(rows.map((m) => [m.id, `Email to ${m.name || m.to}${m.label ? `: ${m.label}` : ""}`]));
    },
  },
  lead: {
    async find(db, orgId, targetId) {
      const [l] = await db.select({ email: leads.email, name: leads.name }).from(leads).where(and(eq(leads.orgId, orgId), eq(leads.id, targetId))).limit(1);
      return l ? { ownerId: null, label: `Lead: ${l.name || l.email}` } : null;
    },
    async labels(db, orgId, ids) {
      const rows = await db
        .select({ id: leads.id, email: leads.email, name: leads.name, company: leads.company })
        .from(leads)
        .where(and(eq(leads.orgId, orgId), inArray(leads.id, ids)));
      return new Map(rows.map((l) => [l.id, `Lead: ${l.name || l.email}${l.company ? ` (${l.company})` : ""}`]));
    },
  },
};

export const REMOVED_LABEL = "Something that was removed";
