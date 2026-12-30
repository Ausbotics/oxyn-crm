import { startTransition, useEffect, useLayoutEffect, useRef, useState } from "react";
import { moveTodoNotes, type TodoState } from "@/app/todo-actions";
import { readPosition } from "@/lib/todos";
import type { Point } from "./camera";
import type { Note } from "./notes";

/** Note key to its new place. */
export type Moves = Record<string, Point>;

/** Moves are sent once this long has passed without another one. */
const WAIT_MS = 10_000;

/** Moves not sent yet are kept in this browser, so leaving or reloading the page doesn't lose them. */
function readMoves(storeKey: string): Moves {
  try {
    const raw: unknown = JSON.parse(window.localStorage.getItem(storeKey) ?? "{}");
    return Object.fromEntries(
      Object.entries(raw as Moves).flatMap(([key, p]) => {
        const at = readPosition(p?.x, p?.y);
        return at ? [[key, at]] : [];
      }),
    );
  } catch {
    return {};
  }
}

function writeMoves(storeKey: string, moves: Moves) {
  try {
    if (Object.keys(moves).length > 0) window.localStorage.setItem(storeKey, JSON.stringify(moves));
    else window.localStorage.removeItem(storeKey);
  } catch {
    // Storage is off or full: the moves are still sent, unless the page is closed first.
  }
}

export const moved = (notes: Note[], moves: Moves): Note[] => notes.map((n) => ({ ...n, ...moves[n.key] }));

/** Moves waiting to be saved. `notes` are as the server has them. */
export function useMoves(storeKey: string, notes: Note[], canMove: (n: Note) => boolean, onError: (message: string) => void) {
  const [waiting, setWaiting] = useState<Moves>({});
  // The same moves, readable from timers and after an await.
  const queue = useRef<Moves>({});
  const timer = useRef<number | undefined>(undefined);
  const now = useRef({ notes, onError });
  useLayoutEffect(() => {
    now.current = { notes, onError };
  });

  const keep = (moves: Moves) => {
    queue.current = moves;
    writeMoves(storeKey, moves);
  };

  const restart = () => {
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(send, WAIT_MS);
  };

  function send() {
    const sent = queue.current;
    const batch = now.current.notes.flatMap((n) => (sent[n.key] ? [{ userId: n.userId, day: n.day, ...sent[n.key]! }] : []));
    if (batch.length === 0) return;
    startTransition(async () => {
      const r = await moveTodoNotes(batch).catch((): TodoState => ({ error: "Couldn't save where you moved your notes. Trying again shortly." }));
      now.current.onError(r.error ?? "");
      if (r.error && !r.rejected) return restart();
      // Saved, or not allowed: either way done with, unless a note was moved again meanwhile.
      keep(Object.fromEntries(Object.entries(queue.current).filter(([key, at]) => at !== sent[key])));
      const left = queue.current;
      startTransition(() => setWaiting(left));
    });
  }

  /** Moves left over from last time. Call once, when the board opens. */
  const restore = (): Moves => {
    const byKey = new Map(notes.map((n) => [n.key, n]));
    keep(Object.fromEntries(Object.entries(readMoves(storeKey)).filter(([key]) => byKey.has(key) && canMove(byKey.get(key)!))));
    setWaiting(queue.current);
    if (Object.keys(queue.current).length > 0) restart();
    return queue.current;
  };

  const add = (moves: Moves) => {
    if (Object.keys(moves).length === 0) return;
    keep({ ...queue.current, ...moves });
    setWaiting(queue.current);
    restart();
  };

  // A note that is gone may come back somewhere else: forget where it was going.
  useEffect(() => {
    const keys = new Set(notes.map((n) => n.key));
    const left = Object.entries(queue.current).filter(([key]) => keys.has(key));
    if (left.length === Object.keys(queue.current).length) return;
    keep(Object.fromEntries(left));
    setWaiting(queue.current);
  }, [notes]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => () => window.clearTimeout(timer.current), []);

  return { waiting, add, restore };
}
