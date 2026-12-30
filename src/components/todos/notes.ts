import { dayLabel } from "@/lib/todos";
import type { Point } from "./camera";

export type Todo = { id: string; userId: string; day: string; title: string; completed: boolean; x: number | null; y: number | null };
export type Person = { id: string; name: string };
/** One sticky note: everything one person has on one day, pinned at x, y. */
export type Note = Point & { key: string; userId: string; name: string; day: string; label: string; hue: string; /** Percent of the hue in the paper. */ shade: number; layer: number; tilt: number; todos: Todo[] };

/** Ordered so neighbours look different; each name is a --g-* color in globals.css. After twelve people they repeat. */
const HUES = ["sun", "sky", "rose", "lime", "violet", "orange", "teal", "magenta", "blue", "green", "coral", "indigo"] as const;
const TILTS = [-1.2, 0.8, -0.5, 1.3, 0, -0.9, 0.5];

/** Percent of a person's color in the paper. Text on a note is only checked to be readable up to `newest`. */
const SHADE = { oldest: 10, newest: 36 };
/** Above every other note; also used by :hover in todos.css. */
const LIFTED = 9999;

/** How strongly a note is colored: the newest of the board's `days` is brightest. `age` counts days with notes, 0 being the oldest. */
export function noteShade(age: number, days: number): number {
  const t = days > 1 ? age / (days - 1) : 1;
  return Math.round(SHADE.oldest + (SHADE.newest - SHADE.oldest) * t);
}

/** A note's z-index: newer days lie over older ones, and a note being moved over them all. */
export const noteLayer = (age: number, moving = false): number => (moving ? LIFTED : Math.min(age + 1, LIFTED - 1));

export const noteKey = (userId: string, day: string): string => `${day}|${userId}`;

/** Notes nobody has pinned yet: a column for each person, a row for each day. */
const GRID = { x: 26, y: 38 };

/** Groups todos into notes, oldest day first, then in the order of `people`. */
export function notesFrom(todos: Todo[], people: Person[], today: string): Note[] {
  const place = new Map(people.map((p, i) => [p.id, i]));
  // Each day's place among the days that have notes, oldest first.
  const age = new Map([...new Set(todos.map((t) => t.day))].sort().map((day, i) => [day, i]));
  const notes = new Map<string, Note>();
  for (const t of todos) {
    const i = place.get(t.userId);
    if (i === undefined) continue;
    const key = noteKey(t.userId, t.day);
    let note = notes.get(key);
    if (!note) {
      note = {
        key,
        userId: t.userId,
        name: people[i]!.name,
        day: t.day,
        label: dayLabel(t.day, today),
        hue: HUES[i % HUES.length]!,
        shade: noteShade(age.get(t.day)!, age.size),
        layer: noteLayer(age.get(t.day)!),
        tilt: TILTS[(i * 3 + Number(t.day.slice(8))) % TILTS.length]!,
        x: t.x ?? i * GRID.x,
        y: t.y ?? age.get(t.day)! * GRID.y,
        todos: [],
      };
      notes.set(key, note);
    }
    note.todos.push(t);
  }
  return [...notes.values()].sort((a, b) => a.day.localeCompare(b.day) || place.get(a.userId)! - place.get(b.userId)!);
}
