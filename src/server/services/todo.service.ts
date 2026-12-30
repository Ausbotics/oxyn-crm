import "server-only";
import { newId } from "@/lib/ids";
import { dayKeyIn } from "@/lib/org-time";
import {
  addDays,
  DEFAULT_REMINDER,
  DONE_DAYS_SHOWN,
  firstReminderAt,
  isDay,
  isReminderUnit,
  readPosition,
  REMINDER_MAX,
  TODO_MAX,
} from "@/lib/todos";
import type { Repositories } from "@/server/repositories";
import type { ReminderState, TodoRow } from "@/server/repositories/contracts/todo";
import { isManager, type Ctx } from "./base";

const BOARD_LIMIT = 1000;
const ARCHIVE_LIMIT = 200;

export type TodoResult = { ok: true } | { ok: false; error: string };
export type TodoInput = { title: string; day: string; userId: string };

/** How far from the old note a todo lands when it is moved to a day (or person) that has no note yet. */
const BESIDE = 4;
/** The most notes moved in one go. */
const MOVE_MAX = 1000;

const GONE: TodoResult = { ok: false, error: "That todo isn't there any more. Refresh the page." };
const NOT_YOURS: TodoResult = { ok: false, error: "Only the person it belongs to, an owner or an admin can change this todo." };

/** Everyone in the organization sees the whole board. Members change and move their own notes; owners and admins anyone's. */
export class TodoService {
  constructor(private readonly repos: Repositories) {}

  private async zone(orgId: string): Promise<string> {
    return (await this.repos.organizations.findById(orgId))?.timezone ?? "UTC";
  }

  async board(ctx: Ctx, archived: boolean, now: Date = new Date()): Promise<{ today: string; todos: TodoRow[] }> {
    const today = dayKeyIn(now.getTime(), await this.zone(ctx.orgId));
    const todos = archived
      ? await this.repos.todos.archived(ctx.orgId, ARCHIVE_LIMIT)
      : await this.repos.todos.board(ctx.orgId, addDays(today, -DONE_DAYS_SHOWN), BOARD_LIMIT);
    return { today, todos };
  }

  /** In the order they joined, so a person's note color stays put as others arrive. */
  async people(ctx: Ctx): Promise<{ id: string; name: string; active: boolean }[]> {
    const members = await this.repos.members.list(ctx.orgId);
    return members
      .sort((a, b) => a.joinedAt.getTime() - b.joinedAt.getTime() || a.userId.localeCompare(b.userId))
      .map((m) => ({ id: m.userId, name: m.name, active: m.active }));
  }

  private async check(ctx: Ctx, input: TodoInput, currentOwner?: string): Promise<{ ok: true; value: TodoInput } | { ok: false; error: string }> {
    const title = input.title.trim().replace(/\s+/g, " ");
    if (!title) return { ok: false, error: "Write what needs doing." };
    if (title.length > TODO_MAX) return { ok: false, error: `Keep it under ${TODO_MAX} characters.` };
    if (!isDay(input.day)) return { ok: false, error: "Pick a day." };
    const userId = input.userId || currentOwner || ctx.userId;
    if (userId !== currentOwner && userId !== ctx.userId) {
      if (!isManager(ctx)) return { ok: false, error: "Only an owner or admin can give todos to someone else." };
      if (!(await this.repos.members.find(ctx.orgId, userId))?.active) return { ok: false, error: "That person isn't active in this organization." };
    }
    return { ok: true, value: { title, day: input.day, userId } };
  }

  /** The todo, if this person may change it. */
  private async mine(ctx: Ctx, id: string): Promise<{ todo: TodoRow } | { problem: TodoResult }> {
    const todo = await this.repos.todos.find(ctx.orgId, id);
    if (!todo) return { problem: GONE };
    return todo.userId === ctx.userId || isManager(ctx) ? { todo } : { problem: NOT_YOURS };
  }

  /** `at` is where to pin the note if this person has none for that day yet. */
  async create(ctx: Ctx, input: TodoInput, at: { x: unknown; y: unknown }): Promise<TodoResult> {
    const c = await this.check(ctx, input);
    if (!c.ok) return c;
    const place = readPosition(at.x, at.y);
    if (!place) return { ok: false, error: "Click a spot on the board to pin it there." };
    await this.repos.todos.placeNote(ctx.orgId, c.value.userId, c.value.day, place);
    await this.repos.todos.create({ id: newId(), orgId: ctx.orgId, createdBy: ctx.userId, ...c.value });
    return { ok: true };
  }

  /** `at` is where its note is now. */
  async update(ctx: Ctx, id: string, input: TodoInput, at: { x: unknown; y: unknown }): Promise<TodoResult> {
    const m = await this.mine(ctx, id);
    if ("problem" in m) return m.problem;
    const c = await this.check(ctx, input, m.todo.userId);
    if (!c.ok) return c;
    const { todo } = m;
    const now = readPosition(at.x, at.y);
    if (now && (c.value.day !== todo.day || c.value.userId !== todo.userId))
      await this.repos.todos.placeNote(ctx.orgId, c.value.userId, c.value.day, { x: now.x + BESIDE, y: now.y + BESIDE });
    return (await this.repos.todos.update(ctx.orgId, id, c.value)) ? { ok: true } : GONE;
  }

  /** Moves one note or several together: all of them, or none if any isn't allowed. */
  async moveNotes(ctx: Ctx, moves: { userId: string; day: string; x: unknown; y: unknown }[]): Promise<TodoResult> {
    if (!isManager(ctx) && moves.some((m) => m.userId !== ctx.userId)) return { ok: false, error: "Only the person it belongs to, an owner or an admin can move a note." };
    const placed = moves.flatMap((m) => {
      const at = readPosition(m.x, m.y);
      return at && isDay(m.day) ? [{ userId: m.userId, day: m.day, ...at }] : [];
    });
    const keys = new Set(placed.map((m) => `${m.day}|${m.userId}`));
    if (placed.length === 0 || placed.length > MOVE_MAX || keys.size !== moves.length) return { ok: false, error: "Notes can't be moved there." };
    return (await this.repos.todos.moveNotes(ctx.orgId, placed)) ? { ok: true } : GONE;
  }

  async setCompleted(ctx: Ctx, id: string, completed: boolean): Promise<TodoResult> {
    const m = await this.mine(ctx, id);
    if ("problem" in m) return m.problem;
    return (await this.repos.todos.setCompleted(ctx.orgId, id, completed)) ? { ok: true } : GONE;
  }

  async setArchived(ctx: Ctx, id: string, archived: boolean): Promise<TodoResult> {
    const m = await this.mine(ctx, id);
    if ("problem" in m) return m.problem;
    return (await this.repos.todos.setArchived(ctx.orgId, id, archived)) ? { ok: true } : GONE;
  }

  async reminder(ctx: Pick<Ctx, "orgId" | "userId">): Promise<ReminderState> {
    return (await this.repos.todos.reminder(ctx.orgId, ctx.userId)) ?? { ...DEFAULT_REMINDER, nextAt: null, lastSentAt: null };
  }

  async saveReminder(ctx: Ctx, input: { enabled: boolean; every: number; unit: string }, now: Date = new Date()): Promise<TodoResult> {
    const { enabled, every, unit } = input;
    if (!isReminderUnit(unit)) return { ok: false, error: "Choose hours, days, weeks or months." };
    if (!Number.isInteger(every) || every < 1 || every > REMINDER_MAX) return { ok: false, error: `Type a whole number from 1 to ${REMINDER_MAX}.` };
    const nextAt = enabled ? firstReminderAt(now, { every, unit }, await this.zone(ctx.orgId)) : null;
    await this.repos.todos.saveReminder(ctx.orgId, ctx.userId, { enabled, every, unit }, nextAt);
    return { ok: true };
  }
}
