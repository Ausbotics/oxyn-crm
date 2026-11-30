import { and, eq, sql, type SQL } from "drizzle-orm";
import { emails, leads, type EmailStatus, type Status } from "@/db/schema";

/** Postgres error code for "a row it points at doesn't exist" (used to undo a statement on purpose). */
export const FK_FAILED = "23503";
export const errCode = (err: unknown) => (err as { cause?: { code?: string } })?.cause?.code ?? (err as { code?: string })?.code;

/** Rows from db.execute come back as an array (some drivers) or as { rows } (others). */
export const rowsOf = <T>(result: unknown): T[] => (Array.isArray(result) ? (result as T[]) : ((result as { rows?: T[] }).rows ?? []));

/** This email in this organization, and (when ownerId is given) only when it is that person's. */
export const ownedBy = (orgId: string, emailId: string, ownerId: string | null): SQL =>
  and(eq(emails.orgId, orgId), eq(emails.id, emailId), ownerId ? eq(emails.ownerId, ownerId) : undefined)!;

/**
 * An app status (draft, sent) as the stored values it covers: "sent" also matches the "opened",
 * "maybe" and "clicked" left in emails saved before opens and clicks stopped being counted.
 */
export const storedStatuses = (statuses: readonly EmailStatus[]): Status[] =>
  statuses.flatMap((s): Status[] => (s === "sent" ? ["sent", "opened", "maybe", "clicked"] : [s]));

/**
 * True when the email was written for a lead from the organization's lead list (a lead in the same
 * organization points at it). Such an email earns the extra lead points once it is sent.
 *
 * The table names are written out on purpose: in a query on emails alone, the query builder leaves column
 * names bare, and a bare "id" inside this subquery would mean the lead's own id, so nothing would ever match.
 * Only use it in queries on the emails table under its own name (not an alias).
 */
export const forLeadSql: SQL<boolean> = sql<boolean>`exists (select 1 from ${leads} as for_lead where for_lead.email_id = "emails"."id" and for_lead.org_id = "emails"."org_id")`;
