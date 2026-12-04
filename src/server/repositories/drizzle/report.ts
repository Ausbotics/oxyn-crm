import { and, desc, eq, gte, isNotNull, lt, sql } from "drizzle-orm";
import type { Db } from "@/db";
import { emails, leadInteractions, leads, users } from "@/db/schema";
import type { DealTotals, ExportActivity, PersonActivity, ReportRepository } from "../contracts/report";

export class DrizzleReportRepository implements ReportRepository {
  constructor(private readonly db: Db) {}

  async perPerson(orgId: string, from: Date, to: Date): Promise<PersonActivity[]> {
    const mail = await this.db
      .select({ userId: emails.ownerId, n: sql<number>`count(*)::int` })
      .from(emails)
      .where(and(eq(emails.orgId, orgId), gte(emails.sentAt, from), lt(emails.sentAt, to)))
      .groupBy(emails.ownerId)
      .limit(1000);
    const touch = await this.db
      .select({ userId: leadInteractions.userId, n: sql<number>`count(*)::int`, meetings: sql<number>`(count(*) filter (where ${leadInteractions.channel} = 'meeting'))::int` })
      .from(leadInteractions)
      .where(and(eq(leadInteractions.orgId, orgId), isNotNull(leadInteractions.userId), gte(leadInteractions.happenedAt, from), lt(leadInteractions.happenedAt, to)))
      .groupBy(leadInteractions.userId)
      .limit(1000);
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
    const [r] = await this.db
      .select({
        won: sql<number>`(count(*) filter (where ${leads.stage} = 'won'))::int`,
        wonValue: sql<number>`coalesce(sum(${leads.dealValue}) filter (where ${leads.stage} = 'won'), 0)::bigint`,
        reachedMeeting: sql<number>`(count(*) filter (where ${leads.stage} = 'meeting'))::int`,
      })
      .from(leads)
      .where(and(eq(leads.orgId, orgId), gte(leads.stageAt, from), lt(leads.stageAt, to)));
    return { won: Number(r?.won ?? 0), wonValue: Number(r?.wonValue ?? 0), reachedMeeting: Number(r?.reachedMeeting ?? 0) };
  }

  async activities(orgId: string, limit: number): Promise<ExportActivity[]> {
    const mail = await this.db
      .select({ at: emails.sentAt, person: users.name, leadEmail: emails.recipientEmail, leadName: emails.recipientName, note: emails.label, step: emails.step, replied: emails.repliedAt })
      .from(emails)
      .leftJoin(users, eq(users.id, emails.ownerId))
      .where(and(eq(emails.orgId, orgId), isNotNull(emails.sentAt)))
      .orderBy(desc(emails.sentAt))
      .limit(limit);
    const touch = await this.db
      .select({ at: leadInteractions.happenedAt, kind: leadInteractions.channel, person: users.name, leadEmail: leads.email, leadName: leads.name, note: leadInteractions.note })
      .from(leadInteractions)
      .innerJoin(leads, and(eq(leads.id, leadInteractions.leadId), eq(leads.orgId, orgId)))
      .leftJoin(users, eq(users.id, leadInteractions.userId))
      .where(eq(leadInteractions.orgId, orgId))
      .orderBy(desc(leadInteractions.happenedAt))
      .limit(limit);
    return [
      ...mail.map((m) => ({ at: m.at!, kind: m.step > 1 ? `email follow-up ${m.step - 1}` : "email", person: m.person, leadEmail: m.leadEmail, leadName: m.leadName, note: m.note ?? "", followUp: m.step > 1, replied: m.replied !== null })),
      ...touch.map((t) => ({ at: t.at, kind: t.kind, person: t.person, leadEmail: t.leadEmail, leadName: t.leadName, note: t.note, followUp: false, replied: false })),
    ]
      .sort((a, b) => b.at.getTime() - a.at.getTime())
      .slice(0, limit);
  }
}
