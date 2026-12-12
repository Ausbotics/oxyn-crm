import { and, eq, sql, type SQL } from "drizzle-orm";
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
