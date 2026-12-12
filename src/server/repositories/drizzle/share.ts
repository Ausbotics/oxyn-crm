import { and, desc, eq, gt, inArray, isNotNull, isNull, or, sql } from "drizzle-orm";
import type { Db } from "@/db";
import { emailStatus, emails, members, organizations, shares, users, type ShareKind } from "@/db/schema";
import { newId } from "@/lib/ids";
import { hashToken, openToken, sealToken } from "@/server/crypto/link-token";
import { forLeadSql } from "./email-parts/shared";
import { REMOVED_LABEL, SHARE_KIND_STORES } from "./share-kinds";
import type {
  EmailShareData,
  LeaderboardRow,
  ReportData,
  ShareListItem,
  ShareRecord,
  ShareRepository,
  ShareTargetInfo,
} from "../contracts/share";

const cols = {
  id: shares.id,
  orgId: shares.orgId,
  createdBy: shares.createdBy,
  kind: shares.kind,
  targetId: shares.targetId,
  token: shares.token,
  recipientUserId: shares.recipientUserId,
  message: shares.message,
  expiresAt: shares.expiresAt,
  revokedAt: shares.revokedAt,
  views: shares.views,
  lastViewedAt: shares.lastViewedAt,
  createdAt: shares.createdAt,
};

const DAY = 86_400_000;

/** Rows leave the repository with the token decrypted; the database only holds it sealed and hashed. */
const readable = <T extends { token: string | null }>(row: T): T => ({ ...row, token: openToken(row.token) });

export class DrizzleShareRepository implements ShareRepository {
  constructor(private readonly db: Db) {}

  async create(s: Parameters<ShareRepository["create"]>[0]): Promise<ShareRecord> {
    const [row] = await this.db
      .insert(shares)
      .values({
        id: newId(),
        orgId: s.orgId,
        createdBy: s.createdBy,
        kind: s.kind,
        targetId: s.targetId,
        token: s.token ? sealToken(s.token) : null,
        tokenHash: s.token ? hashToken(s.token) : null,
        recipientUserId: s.recipientUserId ?? null,
        message: s.message?.slice(0, 500) || null,
        expiresAt: s.expiresAt ?? null,
      })
      .returning(cols);
    return readable(row);
  }

  async listActivePublic(orgId: string, kind: ShareKind, targetId: string | null) {
    const rows = await this.db
      .select(cols)
      .from(shares)
      .where(
        and(
          eq(shares.orgId, orgId),
          eq(shares.kind, kind),
          targetId ? eq(shares.targetId, targetId) : isNull(shares.targetId),
          isNotNull(shares.token),
          isNull(shares.revokedAt),
          or(isNull(shares.expiresAt), gt(shares.expiresAt, new Date())),
        ),
      )
      .orderBy(desc(shares.createdAt));
    return rows.map(readable);
  }

  async findByToken(token: string) {
    const [row] = await this.db.select(cols).from(shares).where(eq(shares.tokenHash, hashToken(token))).limit(1);
    return row ? readable(row) : null;
  }

  async find(orgId: string, id: string) {
    const [row] = await this.db.select(cols).from(shares).where(and(eq(shares.orgId, orgId), eq(shares.id, id))).limit(1);
    return row ? readable(row) : null;
  }

  async revoke(orgId: string, ids: string[]) {
    if (!ids.length) return 0;
    const done = await this.db
      .update(shares)
      .set({ revokedAt: new Date() })
      .where(and(eq(shares.orgId, orgId), inArray(shares.id, ids), isNull(shares.revokedAt)))
      .returning({ id: shares.id });
    return done.length;
  }

  async recordView(id: string) {
    await this.db.update(shares).set({ views: sql`${shares.views} + 1`, lastViewedAt: new Date() }).where(eq(shares.id, id));
  }

  private async withLabels(orgId: string, rows: ShareRecord[]): Promise<ShareListItem[]> {
    if (!rows.length) return [];
    const userIds = [...new Set(rows.flatMap((r) => [r.createdBy, r.recipientUserId].filter((x): x is string => Boolean(x))))];
    const labelOf = new Map<ShareKind, Map<string, string>>();
    await Promise.all(
      (Object.keys(SHARE_KIND_STORES) as ShareKind[]).map(async (kind) => {
        const store = SHARE_KIND_STORES[kind];
        if ("fixed" in store) return;
        const ids = rows.filter((r) => r.kind === kind && r.targetId).map((r) => r.targetId!);
        if (ids.length) labelOf.set(kind, await store.labels(this.db, orgId, ids));
      }),
    );
    const people = await this.db.select({ id: users.id, name: users.name }).from(users).where(inArray(users.id, userIds));
    const name = new Map(people.map((p) => [p.id, p.name]));
    const labelFor = (r: ShareRecord): string => {
      const store = SHARE_KIND_STORES[r.kind];
      if ("fixed" in store) return store.fixed.label;
      return labelOf.get(r.kind)?.get(r.targetId ?? "") ?? REMOVED_LABEL;
    };
    return rows.map((r) => ({
      ...readable(r),
      targetLabel: labelFor(r),
      creatorName: name.get(r.createdBy) ?? "Someone",
      recipientName: r.recipientUserId ? (name.get(r.recipientUserId) ?? "A teammate") : null,
    }));
  }

  async listCreatedBy(orgId: string, userId: string, limit: number) {
    const rows = await this.db.select(cols).from(shares).where(and(eq(shares.orgId, orgId), eq(shares.createdBy, userId))).orderBy(desc(shares.createdAt)).limit(limit);
    return this.withLabels(orgId, rows);
  }

  async listForRecipient(orgId: string, userId: string, limit: number) {
    const rows = await this.db
      .select(cols)
      .from(shares)
      .where(and(eq(shares.orgId, orgId), eq(shares.recipientUserId, userId), isNull(shares.revokedAt)))
      .orderBy(desc(shares.createdAt))
      .limit(limit);
    return this.withLabels(orgId, rows);
  }

  async isSharedWith(orgId: string, userId: string, kind: ShareKind, targetId: string) {
    const [row] = await this.db
      .select({ id: shares.id })
      .from(shares)
      .where(
        and(
          eq(shares.orgId, orgId),
          eq(shares.recipientUserId, userId),
          eq(shares.kind, kind),
          eq(shares.targetId, targetId),
          isNull(shares.revokedAt),
          or(isNull(shares.expiresAt), gt(shares.expiresAt, new Date())),
        ),
      )
      .limit(1);
    return Boolean(row);
  }

  async legacyTokenOf(orgId: string, emailId: string) {
    const [row] = await this.db.select({ t: emails.shareToken }).from(emails).where(and(eq(emails.orgId, orgId), eq(emails.id, emailId))).limit(1);
    return openToken(row?.t);
  }

  async clearLegacyToken(orgId: string, emailId: string) {
    await this.db.update(emails).set({ shareToken: null, shareTokenHash: null }).where(and(eq(emails.orgId, orgId), eq(emails.id, emailId)));
  }

  async findEmailByLegacyToken(token: string) {
    const [row] = await this.db.select({ id: emails.id, orgId: emails.orgId }).from(emails).where(eq(emails.shareTokenHash, hashToken(token))).limit(1);
    return row ?? null;
  }

  async targetInfo(orgId: string, kind: ShareKind, targetId: string | null): Promise<ShareTargetInfo | null> {
    const store = SHARE_KIND_STORES[kind];
    if ("fixed" in store) return { ownerId: null, label: store.fixed.label };
    if (!targetId) return null;
    return store.find(this.db, orgId, targetId);
  }

  async emailData(orgId: string, emailId: string): Promise<EmailShareData | null> {
    const [email] = await this.db
      .select({
        recipientEmail: emails.recipientEmail,
        recipientName: emails.recipientName,
        label: emails.label,
        status: emails.status,
        sentAt: emails.sentAt,
        step: emails.step,
      })
      .from(emails)
      .where(and(eq(emails.orgId, orgId), eq(emails.id, emailId)))
      .limit(1);
    return email ? { ...email, status: emailStatus(email.status) } : null;
  }

  async leaderboardData(orgId: string): Promise<LeaderboardRow[]> {
    const rows = await this.db
      .select({
        userId: users.id,
        name: users.name,
        sent: sql<number>`count(${emails.id}) filter (where ${emails.sentAt} is not null)::int`,
        leadEmails: sql<number>`count(${emails.id}) filter (where ${emails.sentAt} is not null and ${forLeadSql})::int`,
      })
      .from(members)
      .innerJoin(users, eq(users.id, members.userId))
      .leftJoin(emails, and(eq(emails.ownerId, members.userId), eq(emails.orgId, orgId)))
      .where(and(eq(members.organizationId, orgId), eq(users.active, true)))
      .groupBy(users.id, users.name)
      .limit(500);
    return rows.map((r) => ({ ...r, sent: Number(r.sent), leadEmails: Number(r.leadEmails) }));
  }

  async reportData(orgId: string, sinceDays: number): Promise<ReportData> {
    const since = new Date(Date.now() - sinceDays * DAY);
    const [org] = await this.db.select({ tz: organizations.timezone }).from(organizations).where(eq(organizations.id, orgId)).limit(1);
    const timezone = org?.tz || "UTC";
    const local = sql`(${emails.sentAt} at time zone ${timezone})`;
    const rows = await this.db
      .select({
        hour: sql<number>`extract(hour from ${local})::int`,
        dow: sql<number>`extract(dow from ${local})::int`,
        sent: sql<number>`count(*)::int`,
        leadEmails: sql<number>`(count(*) filter (where ${forLeadSql}))::int`,
        followUps: sql<number>`(count(*) filter (where ${emails.step} > 1))::int`,
      })
      .from(emails)
      .where(and(eq(emails.orgId, orgId), isNotNull(emails.sentAt), gt(emails.sentAt, since)))
      .groupBy(sql`1`, sql`2`);
    const out: ReportData = { sent: 0, leadEmails: 0, followUps: 0, sentByHour: Array<number>(24).fill(0), sentByWeekday: Array<number>(7).fill(0), timezone };
    for (const r of rows) {
      const n = Number(r.sent);
      out.sent += n;
      out.leadEmails += Number(r.leadEmails);
      out.followUps += Number(r.followUps);
      out.sentByHour[Number(r.hour)] += n;
      out.sentByWeekday[Number(r.dow)] += n;
    }
    return out;
  }
}
