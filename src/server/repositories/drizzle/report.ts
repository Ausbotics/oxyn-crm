import { and, desc, eq, gte, inArray, isNotNull, lt, lte, sql, type AnyColumn, type SQL } from "drizzle-orm";
import type { Db } from "@/db";
import { emails, leadInteractions, leadStageEvents, leads, payPayments, users } from "@/db/schema";
import { rowsOf } from "./email-parts/shared";
import { leadState } from "@/lib/leads";
import type { DealTotals, ExportActivity, ExportCursor, ExportLead, ExportPage, ExportPayment, PersonActivity, ReportRepository } from "../contracts/report";

const afterCursor = (time: AnyColumn, id: AnyColumn, c: ExportCursor | null): SQL | undefined =>
  c ? and(lte(time, sql`${c.at}::timestamptz`), sql`(${time}, ${id}) < (${c.at}::timestamptz, ${c.id})`) : undefined;

const nextOf = (last: { cursorAt: string; id: string } | undefined, n: number, limit: number): ExportCursor | null =>
  last && n >= limit ? { at: last.cursorAt, id: last.id } : null;

export class DrizzleReportRepository implements ReportRepository {
  constructor(private readonly db: Db) {}

  async perPerson(orgId: string, from: Date, to: Date, userId?: string): Promise<PersonActivity[]> {
    const [mail, touch] = await Promise.all([
      this.db
        .select({ userId: emails.ownerId, n: sql<number>`count(*)::int` })
        .from(emails)
        .where(and(eq(emails.orgId, orgId), gte(emails.sentAt, from), lt(emails.sentAt, to), userId ? eq(emails.ownerId, userId) : undefined))
        .groupBy(emails.ownerId),
      this.db
        .select({ userId: leadInteractions.userId, n: sql<number>`count(*)::int`, meetings: sql<number>`(count(*) filter (where ${leadInteractions.channel} = 'meeting'))::int` })
        .from(leadInteractions)
        .where(and(eq(leadInteractions.orgId, orgId), userId ? eq(leadInteractions.userId, userId) : isNotNull(leadInteractions.userId), gte(leadInteractions.happenedAt, from), lt(leadInteractions.happenedAt, to)))
        .groupBy(leadInteractions.userId),
    ]);
    const by = new Map<string, PersonActivity>();
    for (const m of mail) by.set(m.userId, { userId: m.userId, activities: Number(m.n), meetings: 0 });
    for (const t of touch) {
      const cur = by.get(t.userId!) ?? { userId: t.userId!, activities: 0, meetings: 0 };
      cur.activities += Number(t.n);
      cur.meetings += Number(t.meetings);
      by.set(t.userId!, cur);
    }
    return [...by.values()];
  }

  async replies(orgId: string, from: Date, to: Date): Promise<number> {
    const [r] = await this.db.select({ n: sql<number>`count(*)::int` }).from(emails).where(and(eq(emails.orgId, orgId), gte(emails.repliedAt, from), lt(emails.repliedAt, to)));
    return Number(r?.n ?? 0);
  }

  async deals(orgId: string, from: Date, to: Date): Promise<DealTotals> {
    const [r] = rowsOf<{ won: number | string; won_value: number | string; reached_meeting: number | string }>(
      await this.db.execute(sql`
        with moved as (
          select distinct e.lead_id, e.to_stage from ${leadStageEvents} e
          where e.org_id = ${orgId} and e.at >= ${from.toISOString()}::timestamptz and e.at < ${to.toISOString()}::timestamptz
            and e.to_stage in ('won', 'meeting')
        )
        select
          (count(*) filter (where m.to_stage = 'won'))::int as won,
          coalesce(sum(l.deal_value) filter (where m.to_stage = 'won'), 0)::bigint as won_value,
          (count(*) filter (where m.to_stage = 'meeting'))::int as reached_meeting
        from moved m join ${leads} l on l.id = m.lead_id and l.org_id = ${orgId}`),
    );
    return { won: Number(r?.won ?? 0), wonValue: Number(r?.won_value ?? 0), reachedMeeting: Number(r?.reached_meeting ?? 0) };
  }

  async exportLeads(orgId: string, after: ExportCursor | null, limit: number): Promise<ExportPage<ExportLead>> {
    const rows = await this.db
      .select({
        id: leads.id, cursorAt: sql<string>`${leads.createdAt}::text`, addr: sql<string>`lower(${leads.email})`,
        email: leads.email, name: leads.name, company: leads.company, city: leads.city, country: leads.country, industry: leads.industry,
        source: leads.source, tags: leads.tags, stage: leads.stage, dealValue: leads.dealValue, closeOn: leads.closeOn,
        heldAt: leads.heldAt, contactedAt: leads.contactedAt, notes: leads.notes, createdAt: leads.createdAt,
      })
      .from(leads)
      .where(and(eq(leads.orgId, orgId), afterCursor(leads.createdAt, leads.id, after)))
      .orderBy(desc(leads.createdAt), desc(leads.id))
      .limit(limit);
    if (rows.length === 0) return { rows: [], next: null };
    const ids = rows.map((r) => r.id);
    const addresses = [...new Set(rows.map((r) => r.addr))];
    const address = sql<string>`lower(${emails.recipientEmail})`;
    const [sent, touched] = await Promise.all([
      this.db
        .select({ k: address, n: sql<number>`count(*)::int` })
        .from(emails)
        .where(and(eq(emails.orgId, orgId), isNotNull(emails.sentAt), inArray(address, addresses)))
        .groupBy(address),
      this.db
        .select({ k: leadInteractions.leadId, n: sql<number>`count(*)::int` })
        .from(leadInteractions)
        .where(and(eq(leadInteractions.orgId, orgId), inArray(leadInteractions.leadId, ids)))
        .groupBy(leadInteractions.leadId),
    ]);
    const sentBy = new Map(sent.map((s) => [s.k, Number(s.n)]));
    const touchedBy = new Map(touched.map((t) => [t.k, Number(t.n)]));
    const now = Date.now();
    return {
      rows: rows.map((r) => ({
        email: r.email, name: r.name, company: r.company, city: r.city, state: leadState(r, now), country: r.country, industry: r.industry,
        source: r.source, tags: r.tags, stage: r.stage, dealValue: r.dealValue, closeOn: r.closeOn,
        activities: (sentBy.get(r.addr) ?? 0) + (touchedBy.get(r.id) ?? 0),
        contactedAt: r.contactedAt, notes: r.notes, createdAt: r.createdAt,
      })),
      next: nextOf(rows.at(-1), rows.length, limit),
    };
  }

  async exportEmails(orgId: string, after: ExportCursor | null, limit: number): Promise<ExportPage<ExportActivity>> {
    const rows = await this.db
      .select({ id: emails.id, cursorAt: sql<string>`${emails.sentAt}::text`, at: emails.sentAt, person: users.name, leadEmail: emails.recipientEmail, leadName: emails.recipientName, note: emails.label, step: emails.step, replied: emails.repliedAt })
      .from(emails)
      .leftJoin(users, eq(users.id, emails.ownerId))
      .where(and(eq(emails.orgId, orgId), isNotNull(emails.sentAt), afterCursor(emails.sentAt, emails.id, after)))
      .orderBy(desc(emails.sentAt), desc(emails.id))
      .limit(limit);
    return {
      rows: rows.map((m) => ({ at: m.at!, kind: m.step > 1 ? `email follow-up ${m.step - 1}` : "email", person: m.person, leadEmail: m.leadEmail, leadName: m.leadName, note: m.note ?? "", followUp: m.step > 1, replied: m.replied !== null })),
      next: nextOf(rows.at(-1), rows.length, limit),
    };
  }

  async exportTouchpoints(orgId: string, after: ExportCursor | null, limit: number): Promise<ExportPage<ExportActivity>> {
    const rows = await this.db
      .select({ id: leadInteractions.id, cursorAt: sql<string>`${leadInteractions.happenedAt}::text`, at: leadInteractions.happenedAt, kind: leadInteractions.channel, person: users.name, leadEmail: leads.email, leadName: leads.name, note: leadInteractions.note })
      .from(leadInteractions)
      .innerJoin(leads, and(eq(leads.id, leadInteractions.leadId), eq(leads.orgId, orgId)))
      .leftJoin(users, eq(users.id, leadInteractions.userId))
      .where(and(eq(leadInteractions.orgId, orgId), afterCursor(leadInteractions.happenedAt, leadInteractions.id, after)))
      .orderBy(desc(leadInteractions.happenedAt), desc(leadInteractions.id))
      .limit(limit);
    return {
      rows: rows.map((t) => ({ at: t.at, kind: t.kind, person: t.person, leadEmail: t.leadEmail, leadName: t.leadName, note: t.note, followUp: false, replied: false })),
      next: nextOf(rows.at(-1), rows.length, limit),
    };
  }

  async exportPayments(orgId: string, after: ExportCursor | null, limit: number): Promise<ExportPage<ExportPayment>> {
    const rows = await this.db
      .select({
        id: payPayments.id, cursorAt: sql<string>`${payPayments.createdAt}::text`, createdAt: payPayments.createdAt, status: payPayments.status,
        amountMinor: payPayments.amountMinor, currency: payPayments.currency, refundedMinor: payPayments.refundedMinor, description: payPayments.description,
      })
      .from(payPayments)
      .where(and(eq(payPayments.orgId, orgId), afterCursor(payPayments.createdAt, payPayments.id, after)))
      .orderBy(desc(payPayments.createdAt), desc(payPayments.id))
      .limit(limit);
    return {
      rows: rows.map(({ cursorAt: _c, ...p }) => ({ ...p, amountMinor: Number(p.amountMinor), refundedMinor: Number(p.refundedMinor) })),
      next: nextOf(rows.at(-1), rows.length, limit),
    };
  }
}
