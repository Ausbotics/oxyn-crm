import { and, asc, desc, eq, exists, gte, isNotNull, inArray, isNull, lte, notExists, or, sql } from "drizzle-orm";
import type { Db } from "@/db";
import { members, organizations, todoNotes, todoReminderPrefs as prefs, todos, users } from "@/db/schema";
import { DEFAULT_REMINDER, type ReminderPrefs } from "@/lib/todos";
import type { DueReminder, NoteMove, NotePosition, ReminderState, TodoRepository, TodoRow } from "../contracts/todo";

const cols = { id: todos.id, userId: todos.userId, day: todos.day, title: todos.title, completed: todos.completed, x: todoNotes.x, y: todoNotes.y };
const itsNote = and(eq(todoNotes.orgId, todos.orgId), eq(todoNotes.userId, todos.userId), eq(todoNotes.day, todos.day));
const isMember = and(eq(members.organizationId, todos.orgId), eq(members.userId, todos.userId));

export class DrizzleTodoRepository implements TodoRepository {
  constructor(private readonly db: Db) {}

  async board(orgId: string, doneSince: string, limit: number): Promise<TodoRow[]> {
    const rows = await this.db
      .select({ ...cols, createdAt: todos.createdAt })
      .from(todos)
      .innerJoin(members, isMember)
      .leftJoin(todoNotes, itsNote)
      .where(and(eq(todos.orgId, orgId), isNull(todos.archivedAt), or(eq(todos.completed, false), gte(todos.day, doneSince))))
      // Unfinished first, so a very full board drops finished todos before anything still to do.
      .orderBy(asc(todos.completed), asc(todos.day), asc(todos.createdAt), asc(todos.id))
      .limit(limit);
    // Shown in the order they were added, so a todo stays where it is when it is ticked off.
    return rows
      .sort((a, b) => a.day.localeCompare(b.day) || a.createdAt.getTime() - b.createdAt.getTime() || a.id.localeCompare(b.id))
      .map(({ createdAt: _, ...todo }) => todo);
  }

  async archived(orgId: string, limit: number): Promise<TodoRow[]> {
    return this.db
      .select(cols)
      .from(todos)
      .innerJoin(members, isMember)
      .leftJoin(todoNotes, itsNote)
      .where(and(eq(todos.orgId, orgId), isNotNull(todos.archivedAt)))
      .orderBy(desc(todos.archivedAt), asc(todos.id))
      .limit(limit);
  }

  async find(orgId: string, id: string): Promise<TodoRow | null> {
    const [row] = await this.db.select(cols).from(todos).leftJoin(todoNotes, itsNote).where(and(eq(todos.orgId, orgId), eq(todos.id, id))).limit(1);
    return row ?? null;
  }

  async create(t: { id: string; orgId: string; userId: string; createdBy: string; day: string; title: string }): Promise<void> {
    await this.db.insert(todos).values(t);
  }

  async placeNote(orgId: string, userId: string, day: string, at: NotePosition): Promise<void> {
    await this.db
      .insert(todoNotes)
      .values({ orgId, userId, day, ...at })
      .onConflictDoUpdate({
        target: [todoNotes.orgId, todoNotes.userId, todoNotes.day],
        set: { ...at, updatedAt: new Date() },
        setWhere: notExists(this.onNote(orgId, userId, day)),
      });
  }

  async moveNotes(orgId: string, moves: NoteMove[]): Promise<boolean> {
    const shown = await this.db
      .selectDistinct({ userId: todos.userId, day: todos.day })
      .from(todos)
      .where(and(eq(todos.orgId, orgId), inArray(todos.userId, moves.map((m) => m.userId)), inArray(todos.day, moves.map((m) => m.day)), isNull(todos.archivedAt)));
    const updatedAt = new Date();
    const rows = moves
      .filter((m) => shown.some((s) => s.userId === m.userId && s.day === m.day))
      .map(({ userId, day, x, y }) => ({ orgId, userId, day, x, y, updatedAt }));
    if (rows.length === 0) return false;
    await this.db
      .insert(todoNotes)
      .values(rows)
      .onConflictDoUpdate({
        target: [todoNotes.orgId, todoNotes.userId, todoNotes.day],
        set: { x: sql`excluded.x`, y: sql`excluded.y`, updatedAt },
      });
    return true;
  }

  /** The todos showing on a note. */
  private onNote(orgId: string, userId: string, day: string) {
    return this.db
      .select({ id: todos.id })
      .from(todos)
      .where(and(eq(todos.orgId, orgId), eq(todos.userId, userId), eq(todos.day, day), isNull(todos.archivedAt)));
  }

  async update(orgId: string, id: string, patch: { userId: string; day: string; title: string }): Promise<boolean> {
    return this.patch(orgId, id, patch, isNull(todos.archivedAt));
  }

  async setCompleted(orgId: string, id: string, completed: boolean): Promise<boolean> {
    return this.patch(orgId, id, { completed, completedAt: completed ? new Date() : null }, isNull(todos.archivedAt));
  }

  async setArchived(orgId: string, id: string, archived: boolean): Promise<boolean> {
    return this.patch(orgId, id, { archivedAt: archived ? new Date() : null });
  }

  private async patch(orgId: string, id: string, set: Partial<typeof todos.$inferInsert>, extra?: ReturnType<typeof isNull>): Promise<boolean> {
    const rows = await this.db
      .update(todos)
      .set({ ...set, updatedAt: new Date() })
      .where(and(eq(todos.orgId, orgId), eq(todos.id, id), extra))
      .returning({ id: todos.id });
    return rows.length > 0;
  }

  async pending(orgId: string, userId: string, limit: number) {
    const rows = await this.db
      .select({ day: todos.day, title: todos.title, total: sql<number>`count(*) over ()::int` })
      .from(todos)
      .where(and(eq(todos.orgId, orgId), eq(todos.userId, userId), isNull(todos.archivedAt), eq(todos.completed, false)))
      .orderBy(asc(todos.day), asc(todos.createdAt), asc(todos.id))
      .limit(limit);
    return { rows: rows.map(({ day, title }) => ({ day, title })), total: rows[0]?.total ?? 0 };
  }

  async reminder(orgId: string, userId: string): Promise<ReminderState | null> {
    const [row] = await this.db
      .select({ enabled: prefs.enabled, every: prefs.every, unit: prefs.unit, nextAt: prefs.nextAt, lastSentAt: prefs.lastSentAt })
      .from(prefs)
      .where(and(eq(prefs.orgId, orgId), eq(prefs.userId, userId)))
      .limit(1);
    return row ?? null;
  }

  async saveReminder(orgId: string, userId: string, p: ReminderPrefs, nextAt: Date | null): Promise<void> {
    const set = { enabled: p.enabled, every: p.every, unit: p.unit, nextAt, updatedAt: new Date() };
    await this.db
      .insert(prefs)
      .values({ orgId, userId, ...set })
      .onConflictDoUpdate({ target: [prefs.orgId, prefs.userId], set });
  }

  async dueReminders(now: Date, limit: number): Promise<DueReminder[]> {
    const hasPending = this.db
      .select({ one: sql`1` })
      .from(todos)
      .where(and(eq(todos.orgId, members.organizationId), eq(todos.userId, members.userId), isNull(todos.archivedAt), eq(todos.completed, false)));
    const rows = await this.db
      .select({
        orgId: organizations.id,
        orgName: organizations.name,
        timezone: organizations.timezone,
        userId: users.id,
        name: users.name,
        email: users.email,
        every: prefs.every,
        unit: prefs.unit,
        nextAt: prefs.nextAt,
      })
      .from(members)
      .innerJoin(users, eq(users.id, members.userId))
      .innerJoin(organizations, eq(organizations.id, members.organizationId))
      .leftJoin(prefs, and(eq(prefs.orgId, members.organizationId), eq(prefs.userId, members.userId)))
      .where(
        and(
          eq(users.active, true),
          sql`${users.banned} is not true`,
          isNull(members.pausedAt),
          isNull(organizations.suspendedAt),
          sql`${prefs.enabled} is not false`,
          or(isNull(prefs.nextAt), lte(prefs.nextAt, now)),
          exists(hasPending),
        ),
      )
      .orderBy(sql`${prefs.nextAt} asc nulls first`)
      .limit(limit);
    return rows.map((r) => ({ ...r, every: r.every ?? DEFAULT_REMINDER.every, unit: r.unit ?? DEFAULT_REMINDER.unit }));
  }

  async claimReminder(orgId: string, userId: string, seen: Date | null, next: Date): Promise<boolean> {
    const rows = await this.db
      .insert(prefs)
      .values({ orgId, userId, nextAt: next })
      .onConflictDoUpdate({
        target: [prefs.orgId, prefs.userId],
        set: { nextAt: next },
        setWhere: and(eq(prefs.enabled, true), seen ? eq(prefs.nextAt, seen) : isNull(prefs.nextAt)),
      })
      .returning({ userId: prefs.userId });
    return rows.length > 0;
  }

  async releaseReminder(orgId: string, userId: string, claimed: Date, back: Date): Promise<void> {
    await this.db
      .update(prefs)
      .set({ nextAt: back })
      .where(and(eq(prefs.orgId, orgId), eq(prefs.userId, userId), eq(prefs.nextAt, claimed)));
  }

  async markReminderSent(orgId: string, userId: string, at: Date): Promise<void> {
    await this.db.update(prefs).set({ lastSentAt: at }).where(and(eq(prefs.orgId, orgId), eq(prefs.userId, userId)));
  }
}
