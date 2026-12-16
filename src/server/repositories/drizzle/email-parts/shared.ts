import { and, eq, sql, type AnyColumn, type SQL } from "drizzle-orm";
import { emails, leads, type EmailStatus, type Status } from "@/db/schema";

export const FK_FAILED = "23503";
export const errCode = (err: unknown) =>
  (err as { cause?: { code?: string } })?.cause?.code ??
  (err as { code?: string })?.code;

export const rowsOf = <T>(result: unknown): T[] =>
  Array.isArray(result)
    ? (result as T[])
    : ((result as { rows?: T[] }).rows ?? []);

export const ownedBy = (
  orgId: string,
  emailId: string,
  ownerId: string | null,
): SQL =>
  and(
    eq(emails.orgId, orgId),
    eq(emails.id, emailId),
    ownerId ? eq(emails.ownerId, ownerId) : undefined,
  )!;

export const storedStatuses = (statuses: readonly EmailStatus[]): Status[] =>
  statuses.flatMap((s): Status[] => [s]);

export const forLeadSql: SQL<boolean> = sql<boolean>`exists (select 1 from ${leads} as for_lead where for_lead.email_id = "emails"."id" and for_lead.org_id = "emails"."org_id")`;

/** Ids of every email in the thread `id` belongs to, as a subquery. `id` may be a value or an outer column. */
export const chainIdsOf = (orgId: string, id: string | SQL | AnyColumn): SQL => sql`(
  select e.id from ${emails} e
  where e.org_id = ${orgId} and e.thread_id = (select t.thread_id from ${emails} t where t.org_id = ${orgId} and t.id = ${id})
)`;
