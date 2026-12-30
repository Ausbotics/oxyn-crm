import type { ReminderUnit } from "@/domain/types";
import type { ReminderPrefs } from "@/lib/todos";

/** x and y are where its note is pinned (see todoNotes in the schema); null if that was never set. */
export type TodoRow = { id: string; userId: string; day: string; title: string; completed: boolean; x: number | null; y: number | null };

export type NotePosition = { x: number; y: number };
export type NoteMove = NotePosition & { userId: string; day: string };

export type ReminderState = ReminderPrefs & { nextAt: Date | null; lastSentAt: Date | null };

export type DueReminder = {
  orgId: string;
  orgName: string;
  timezone: string;
  userId: string;
  name: string;
  email: string;
  every: number;
  unit: ReminderUnit;
  /** Null when this person has never been scheduled. */
  nextAt: Date | null;
};

export interface TodoRepository {
  /** Not archived: everything unfinished, plus finished todos from `doneSince` on. Current members only. */
  board(orgId: string, doneSince: string, limit: number): Promise<TodoRow[]>;
  archived(orgId: string, limit: number): Promise<TodoRow[]>;
  find(orgId: string, id: string): Promise<TodoRow | null>;
  create(t: { id: string; orgId: string; userId: string; createdBy: string; day: string; title: string }): Promise<void>;
  /** Pin a new note. A note that already shows todos keeps its place; an empty one left behind moves here. */
  placeNote(orgId: string, userId: string, day: string, at: NotePosition): Promise<void>;
  /** Move notes, all in one step. Any without todos on them are skipped; false if that leaves none. */
  moveNotes(orgId: string, moves: NoteMove[]): Promise<boolean>;
  update(orgId: string, id: string, patch: { userId: string; day: string; title: string }): Promise<boolean>;
  setCompleted(orgId: string, id: string, completed: boolean): Promise<boolean>;
  setArchived(orgId: string, id: string, archived: boolean): Promise<boolean>;
  pending(orgId: string, userId: string, limit: number): Promise<{ rows: { day: string; title: string }[]; total: number }>;

  reminder(orgId: string, userId: string): Promise<ReminderState | null>;
  saveReminder(orgId: string, userId: string, prefs: ReminderPrefs, nextAt: Date | null): Promise<void>;
  /** People with reminders on and something pending who are due now, or were never scheduled. */
  dueReminders(now: Date, limit: number): Promise<DueReminder[]>;
  /** Move a reminder to its next time. False if another run, or the person's own change, got there first. */
  claimReminder(orgId: string, userId: string, seen: Date | null, next: Date): Promise<boolean>;
  /** Put a claimed reminder back after a send that surely failed, so the next run tries again. */
  releaseReminder(orgId: string, userId: string, claimed: Date, back: Date): Promise<void>;
  markReminderSent(orgId: string, userId: string, at: Date): Promise<void>;
}
