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

/**
 * Ids of every email in the chain `id` is part of, as a subquery: up through `thread_id` to the initiate,
 * then down through everything that follows on from it. `id` may be a value or an outer column.
 */
export const chainIdsOf = (orgId: string, id: string | SQL | AnyColumn): SQL => sql`(
  with recursive up as (
    select e.id, e.thread_id from ${emails} e where e.org_id = ${orgId} and e.id = ${id}
    union all
    select e.id, e.thread_id from ${emails} e join up on e.id = up.thread_id where e.org_id = ${orgId}
  ), down as (
    select up.id from up where up.thread_id is null
    union all
    select e.id from ${emails} e join down on e.thread_id = down.id where e.org_id = ${orgId}
  )
  select id from down
)`;

/** Ids of the emails that follow on from `id`, directly or further down its chain, as a subquery. */
export const laterIdsOf = (orgId: string, id: string | SQL | AnyColumn): SQL => sql`(
  with recursive down as (
    select e.id from ${emails} e where e.org_id = ${orgId} and e.thread_id = ${id}
    union all
    select e.id from ${emails} e join down on e.thread_id = down.id where e.org_id = ${orgId}
  )
  select id from down
)`;
