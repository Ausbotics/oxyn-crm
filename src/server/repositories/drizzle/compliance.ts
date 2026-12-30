import { and, eq, getTableColumns, gte, isNotNull, lt, ne, notLike, or, sql } from "drizzle-orm";
import type { Db } from "@/db";
import {
  auditLogs,
  authSessions,
  authVerifications,
  campaignMemberTargets,
  celebrationsSeen,
  emailTemplates,
  emails,
  invitations,
  leadAccessLinks,
  leadInteractions,
  leadStageEvents,
  leads,
  members,
  notifications,
  organizations,
  shares,
  todoReminderPrefs,
  todos,
  users,
} from "@/db/schema";
import { hashToken, isSealedToken, sealToken } from "@/server/crypto/link-token";
import type { CelebrationSeenRepository, MaintenanceRepository, PersonalDataExport, PersonalDataRepository, PurgeCounts, SeenCelebration } from "../contracts/compliance";
import { RETENTION_DAYS } from "../contracts/compliance";

const daysAgo = (days: number) => sql`now() - make_interval(days => ${days})`;

function without<T extends Record<string, unknown>, K extends keyof T>(cols: T, ...drop: K[]): Omit<T, K> {
  const out = { ...cols };
  for (const k of drop) delete out[k];
  return out;
}

export class DrizzlePersonalDataRepository implements PersonalDataRepository {
  constructor(private readonly db: Db) {}

  async exportFor(userId: string): Promise<PersonalDataExport> {
    const db = this.db;
    // Secrets (tokens, password hashes, encrypted Slack links) are never part of an export.
    const userCols = getTableColumns(users);
    const [account] = await db.select(userCols).from(users).where(eq(users.id, userId)).limit(1);
    const [memberships, emailsSent, leadRows, leadActivity, stageChanges, templates, campaignTargets, todoRows, todoReminders, notes, sharesCreated, securityLog] = await Promise.all([
      db
        .select({ organization: organizations.name, role: members.role, joinedAt: members.createdAt })
        .from(members)
        .innerJoin(organizations, eq(organizations.id, members.organizationId))
        .where(eq(members.userId, userId)),
      db.select(without(getTableColumns(emails), "token", "shareToken", "shareTokenHash")).from(emails).where(eq(emails.ownerId, userId)),
      db.select(getTableColumns(leads)).from(leads).where(or(eq(leads.addedBy, userId), eq(leads.heldBy, userId))),
      db.select(getTableColumns(leadInteractions)).from(leadInteractions).where(eq(leadInteractions.userId, userId)),
      db.select(getTableColumns(leadStageEvents)).from(leadStageEvents).where(eq(leadStageEvents.userId, userId)),
      db.select(getTableColumns(emailTemplates)).from(emailTemplates).where(eq(emailTemplates.createdBy, userId)),
      db.select(getTableColumns(campaignMemberTargets)).from(campaignMemberTargets).where(eq(campaignMemberTargets.userId, userId)),
      db.select(getTableColumns(todos)).from(todos).where(or(eq(todos.userId, userId), eq(todos.createdBy, userId))),
      db.select(getTableColumns(todoReminderPrefs)).from(todoReminderPrefs).where(eq(todoReminderPrefs.userId, userId)),
      db.select(getTableColumns(notifications)).from(notifications).where(eq(notifications.userId, userId)),
      db.select(without(getTableColumns(shares), "token", "tokenHash")).from(shares).where(eq(shares.createdBy, userId)),
      db
        .select(getTableColumns(auditLogs))
        .from(auditLogs)
        .where(or(eq(auditLogs.actorId, userId), and(eq(auditLogs.targetType, "user"), eq(auditLogs.targetId, userId)))),
    ]);
    return {
      exportedAt: new Date().toISOString(),
      account: account ?? null,
      memberships,
      emailsSent,
      leadsAddedOrHeld: leadRows,
      leadActivity,
      stageChanges,
      templates,
      campaignTargets,
      todos: todoRows,
      todoReminders,
      notifications: notes,
      sharesCreated,
      // Rows about this person written by someone else (an admin changing their role, say) keep that other
      // person's IP address and browser out of this export.
      securityLog: securityLog.map((r) => (r.actorId === userId ? r : { ...r, ip: null, userAgent: null })),
    };
  }
}

export class DrizzleMaintenanceRepository implements MaintenanceRepository {
  constructor(private readonly db: Db) {}

  async purgeExpired(): Promise<PurgeCounts> {
    const db = this.db;
    const ended = RETENTION_DAYS.endedLinks;
    const [s, v, i, sh, n, a, c, al] = await Promise.all([
      db.delete(authSessions).where(lt(authSessions.expiresAt, sql`now()`)).returning({ id: authSessions.id }),
      // Reset links and other verification values. Rate-limit counters (same table) clean themselves up.
      db
        .delete(authVerifications)
        .where(and(lt(authVerifications.expiresAt, daysAgo(1)), notLike(authVerifications.id, "rate-limit:%")))
        .returning({ id: authVerifications.id }),
      db
        .delete(invitations)
        .where(or(and(ne(invitations.status, "pending"), lt(invitations.createdAt, daysAgo(ended))), lt(invitations.expiresAt, daysAgo(ended))))
        .returning({ id: invitations.id }),
      db
        .delete(shares)
        .where(or(lt(shares.revokedAt, daysAgo(ended)), lt(shares.expiresAt, daysAgo(ended))))
        .returning({ id: shares.id }),
      db.delete(notifications).where(lt(notifications.createdAt, daysAgo(RETENTION_DAYS.notifications))).returning({ id: notifications.id }),
      db.delete(auditLogs).where(lt(auditLogs.createdAt, daysAgo(RETENTION_DAYS.auditLog))).returning({ id: auditLogs.id }),
      db.delete(celebrationsSeen).where(lt(celebrationsSeen.seenAt, daysAgo(RETENTION_DAYS.celebrationsSeen))).returning({ kind: celebrationsSeen.kind }),
      // Tutorial-site access links, like share links: 30 days after they expired or were revoked.
      db
        .delete(leadAccessLinks)
        .where(or(lt(leadAccessLinks.revokedAt, daysAgo(ended)), lt(leadAccessLinks.expiresAt, daysAgo(ended))))
        .returning({ id: leadAccessLinks.id }),
    ]);
    return { sessions: s.length, verifications: v.length, invitations: i.length, shares: sh.length, notifications: n.length, auditLog: a.length, celebrationsSeen: c.length, accessLinks: al.length };
  }

  async protectLegacyTokens(batch: number): Promise<number> {
    const db = this.db;
    let done = 0;
    // Share links: encrypt the stored token (its hash was filled in by migration 0020).
    const plainShares = await db
      .select({ id: shares.id, token: shares.token })
      .from(shares)
      .where(and(isNotNull(shares.token), notLike(shares.token, "enc:%")))
      .limit(batch);
    for (const r of plainShares) {
      if (!r.token || isSealedToken(r.token)) continue;
      await db.update(shares).set({ token: sealToken(r.token), tokenHash: hashToken(r.token) }).where(and(eq(shares.id, r.id), eq(shares.token, r.token)));
      done++;
    }
    // Legacy email share links: same.
    const plainEmailShares = await db
      .select({ id: emails.id, token: emails.shareToken })
      .from(emails)
      .where(and(isNotNull(emails.shareToken), notLike(emails.shareToken, "enc:%")))
      .limit(batch);
    for (const r of plainEmailShares) {
      if (!r.token || isSealedToken(r.token)) continue;
      await db.update(emails).set({ shareToken: sealToken(r.token), shareTokenHash: hashToken(r.token) }).where(and(eq(emails.id, r.id), eq(emails.shareToken, r.token)));
      done++;
    }
    // Old link-forwarding tokens are never shown, so the hash replaces them (SHA-256 hex is 64 chars).
    const plainEmailTokens = await db
      .select({ id: emails.id, token: emails.token })
      .from(emails)
      .where(sql`length(${emails.token}) <> 64`)
      .limit(batch);
    for (const r of plainEmailTokens) {
      await db.update(emails).set({ token: hashToken(r.token) }).where(and(eq(emails.id, r.id), eq(emails.token, r.token)));
      done++;
    }
    // Invites made before link tokens keep working by id until used or expired (at most 7 days); then purged.
    return done;
  }
}

export class DrizzleCelebrationSeenRepository implements CelebrationSeenRepository {
  constructor(private readonly db: Db) {}

  async recent(userId: string, orgId: string, since: Date): Promise<SeenCelebration[]> {
    return this.db
      .select({ kind: celebrationsSeen.kind, period: celebrationsSeen.period })
      .from(celebrationsSeen)
      .where(and(eq(celebrationsSeen.userId, userId), eq(celebrationsSeen.orgId, orgId), gte(celebrationsSeen.seenAt, since)));
  }

  async mark(userId: string, orgId: string, seen: SeenCelebration): Promise<boolean> {
    const made = await this.db
      .insert(celebrationsSeen)
      .values({ userId, orgId, kind: seen.kind, period: seen.period })
      .onConflictDoNothing()
      .returning({ kind: celebrationsSeen.kind });
    return made.length > 0;
  }
}
