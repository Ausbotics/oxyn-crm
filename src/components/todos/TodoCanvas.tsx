"use client";

import { useEffect, useLayoutEffect, useOptimistic, useRef, useState, useTransition, type CSSProperties, type KeyboardEvent, type MouseEvent, type PointerEvent } from "react";
import { moveTodoNote, setTodoArchived, setTodoCompleted, type TodoState } from "@/app/todo-actions";
import { Notice } from "@/components/ui";
import { readPosition } from "@/lib/todos";
import { NOTE_W, centerOn, openingView, panBy, toWorld, zoomAt, type Camera, type Point } from "./camera";
import { ConfirmChange, type Asking } from "./ConfirmChange";
import { StickyNote } from "./StickyNote";
import { TodoDialog } from "./TodoDialog";
import { noteLayer, type Note, type Person, type Todo } from "./notes";

type Change = { todo: string; completed: boolean } | { todo: string; gone: true } | ({ note: string } & Point);
type Dialog = { todo?: Todo; day: string; userId: string; at: Point };
type Held = Point & { key: string };
type Gesture = {
  /** The note being dragged; without one the drag moves the view. */
  note: Note | null;
  from: Point;
  last: Point;
  moving: boolean;
};

/** How far a press may wander, in px, and still count as a click. */
const SLOP = { mouse: 4, touch: 10 };
const ARROWS: Record<string, [number, number]> = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] };
const KEY_PAN = 80;

function apply(notes: Note[], c: Change): Note[] {
  if ("note" in c) return notes.map((n) => (n.key === c.note ? { ...n, x: c.x, y: c.y } : n));
  return notes
    .map((n) => ({ ...n, todos: n.todos.flatMap((t) => (t.id !== c.todo ? [t] : "gone" in c ? [] : [{ ...t, completed: c.completed }])) }))
    .filter((n) => n.todos.length > 0);
}

/**
 * The pin board: an endless canvas in a fixed frame. Scroll or drag the board to move around, ctrl + scroll or pinch
 * to zoom, click an empty spot to pin a todo there, drag a note to move it.
 */
export function TodoCanvas({ notes, today, meId, manager, assignees }: { notes: Note[]; today: string; meId: string; manager: boolean; assignees: Person[] }) {
  const [shown, change] = useOptimistic(notes, apply);
  const [error, setError] = useState("");
  const [, start] = useTransition();
  const [dialog, setDialog] = useState<Dialog | null>(null);
  const [asking, setAsking] = useState<Asking | null>(null);
  // Null until the frame has been measured in the browser.
  const [camera, setCamera] = useState<Camera | null>(null);
  const [held, setHeld] = useState<Held | null>(null);
  const [panning, setPanning] = useState(false);

  const frame = useRef<HTMLDivElement>(null);
  const pointers = useRef(new Map<number, Point>());
  const gesture = useRef<Gesture | null>(null);
  /** Set when a press turned into a drag or pinch, so the click that follows it does nothing. */
  const dragged = useRef(false);
  const reveal = useRef<string | null>(null);

  const width = () => frame.current!.clientWidth;
  const spot = (e: { clientX: number; clientY: number }): Point => {
    const box = frame.current!.getBoundingClientRect();
    return { x: e.clientX - box.left, y: e.clientY - box.top };
  };
  const middle = (): Point => ({ x: width() / 2, y: frame.current!.clientHeight / 2 });
  const move = (step: (cam: Camera, w: number) => Camera) => setCamera((cam) => cam && step(cam, width()));
  const canEdit = (n: Note) => manager || n.userId === meId;

  /** Your own note for the latest day, or the team's notes for today if you have none. */
  const opening = () => {
    const w = width();
    // Notes come oldest day first.
    const mine = shown.findLast((n) => n.userId === meId);
    const el = mine && frame.current!.querySelector<HTMLElement>(`[data-note="${CSS.escape(mine.key)}"]`);
    setCamera(mine && el ? centerOn(mine, (el.offsetHeight / w) * 100, w, frame.current!.clientHeight) : openingView(shown, today, w));
  };
  useLayoutEffect(opening, []); // eslint-disable-line react-hooks/exhaustive-deps

  // React's own wheel listener is passive, and this one has to stop the browser zooming the page.
  useEffect(() => {
    const el = frame.current!;
    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      const unit = e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? el.clientHeight : 1;
      const dx = e.deltaX * unit;
      const dy = e.deltaY * unit;
      if (e.ctrlKey || e.metaKey) {
        const p = spot(e);
        move((cam, w) => zoomAt(cam, w, p, Math.exp(-Math.max(-30, Math.min(30, dy)) / 100)));
      } else if (e.shiftKey && dx === 0) move((cam, w) => panBy(cam, w, dy, 0));
      else move((cam, w) => panBy(cam, w, dx, dy));
    };
    el.addEventListener("wheel", onWheel, { passive: false });
    return () => el.removeEventListener("wheel", onWheel);
  }, []);

  /** Bring a note into view if any of it is outside the frame. */
  const show = (el: Element) => {
    const box = frame.current!.getBoundingClientRect();
    const r = el.getBoundingClientRect();
    const pad = 24;
    const off = (lo: number, hi: number, min: number, max: number) => (lo < min + pad ? lo - min - pad : hi > max - pad ? Math.min(hi - max + pad, lo - min - pad) : 0);
    const dx = off(r.left, r.right, box.left, box.right);
    const dy = off(r.top, r.bottom, box.top, box.bottom);
    if (dx || dy) move((cam, w) => panBy(cam, w, dx, dy));
  };

  // A new todo joins the note its person already has for that day, which may be off screen: go to it.
  useEffect(() => {
    const el = reveal.current && frame.current!.querySelector(`[data-note="${CSS.escape(reveal.current)}"]`);
    if (!el) return;
    reveal.current = null;
    show(el);
  }, [notes]);

  const save = (c: Change, work: () => Promise<TodoState>) => {
    setError("");
    start(async () => {
      change(c);
      const r = await work().catch((): TodoState => ({ error: "Couldn't save just now. Please try again." }));
      if (r.error) setError(r.error);
    });
  };

  /** Owners and admins confirm changes to other people's todos. Members can only change their own. */
  const confirmed = (a: Omit<Asking, "name">) => {
    if (a.todo.userId === meId) a.run();
    else setAsking({ ...a, name: notes.find((n) => n.userId === a.todo.userId)?.name ?? "this person" });
  };

  const drop = (n: Note, to: Point) => {
    const at = readPosition(to.x, to.y);
    setHeld(null);
    if (at && (at.x !== n.x || at.y !== n.y)) save({ note: n.key, ...at }, () => moveTodoNote(n.userId, n.day, at.x, at.y));
  };

  function onPointerDown(e: PointerEvent) {
    if (e.button !== 0 && e.button !== 1) return;
    if (pointers.current.size === 0) dragged.current = false;
    const p = spot(e);
    pointers.current.set(e.pointerId, p);
    if (pointers.current.size > 1) {
      // A second finger: stop dragging and pinch instead.
      gesture.current = null;
      dragged.current = true;
      setHeld(null);
      for (const id of pointers.current.keys()) frame.current!.setPointerCapture(id);
      return;
    }
    const key = (e.target as Element).closest<HTMLElement>("[data-note]")?.dataset.note;
    const note = e.button === 0 ? shown.find((n) => n.key === key && canEdit(n)) : undefined;
    gesture.current = { note: note ?? null, from: p, last: p, moving: false };
  }

  function onPointerMove(e: PointerEvent) {
    const was = pointers.current.get(e.pointerId);
    if (!was || !camera) return;
    const p = spot(e);
    pointers.current.set(e.pointerId, p);
    if (pointers.current.size === 2) {
      const other = [...pointers.current].find(([id]) => id !== e.pointerId)![1];
      const gap = (a: Point) => Math.max(1, Math.hypot(a.x - other.x, a.y - other.y));
      const mid = (a: Point) => ({ x: (a.x + other.x) / 2, y: (a.y + other.y) / 2 });
      const [m0, m1] = [mid(was), mid(p)];
      move((cam, w) => zoomAt(panBy(cam, w, m0.x - m1.x, m0.y - m1.y), w, m1, gap(p) / gap(was)));
      return;
    }
    const g = gesture.current;
    if (!g) return;
    if (!g.moving) {
      if (Math.hypot(p.x - g.from.x, p.y - g.from.y) < (e.pointerType === "mouse" ? SLOP.mouse : SLOP.touch)) return;
      g.moving = true;
      dragged.current = true;
      frame.current!.setPointerCapture(e.pointerId);
      if (!g.note) setPanning(true);
    }
    if (g.note) setHeld(heldAt(g, p, camera));
    else {
      const { last } = g;
      move((cam, w) => panBy(cam, w, last.x - p.x, last.y - p.y));
    }
    g.last = p;
  }

  /** Where the dragged note is with the pointer at `p`: in world units, so scrolling while dragging works too. */
  function heldAt(g: Gesture, p: Point, cam: Camera): Held {
    const a = toWorld(cam, width(), g.from);
    const b = toWorld(cam, width(), p);
    return { key: g.note!.key, x: g.note!.x + b.x - a.x, y: g.note!.y + b.y - a.y };
  }

  function onPointerUp(e: PointerEvent) {
    if (!pointers.current.delete(e.pointerId)) return;
    const g = gesture.current;
    gesture.current = null;
    setPanning(false);
    if (g?.moving && g.note && camera) {
      if (e.type === "pointercancel") setHeld(null);
      else drop(g.note, heldAt(g, spot(e), camera));
    }
  }

  function onClickCapture(e: MouseEvent) {
    if (!dragged.current) return;
    dragged.current = false;
    e.preventDefault();
    e.stopPropagation();
  }

  /** The new note hangs from where you clicked: its pin goes there. */
  const pinAt = (p: Point) => {
    if (!camera) return;
    const at = toWorld(camera, width(), p);
    setDialog({ day: today, userId: meId, at: { x: at.x - NOTE_W / 2, y: at.y } });
  };

  function onKeyDown(e: KeyboardEvent) {
    if (e.target !== e.currentTarget || e.ctrlKey || e.metaKey || e.altKey) return;
    const arrow = ARROWS[e.key];
    if (arrow) move((cam, w) => panBy(cam, w, arrow[0] * KEY_PAN, arrow[1] * KEY_PAN));
    else if (e.key === "+" || e.key === "=") move((cam, w) => zoomAt(cam, w, middle(), 1.25));
    else if (e.key === "-") move((cam, w) => zoomAt(cam, w, middle(), 0.8));
    else if (e.key === "0") opening();
    else if (e.key === "Enter") pinAt(middle());
    else return;
    e.preventDefault();
  }

  function onPinKey(n: Note, e: KeyboardEvent) {
    const arrow = ARROWS[e.key];
    if (!arrow) return;
    e.preventDefault();
    const at = held?.key === n.key ? held : n;
    setHeld({ key: n.key, x: at.x + arrow[0], y: at.y + arrow[1] });
  }

  return (
    <>
      <div
        ref={frame}
        className="td-canvas"
        role="region"
        aria-label="Todo board"
        aria-describedby="td-help"
        tabIndex={0}
        data-panning={panning || undefined}
        style={camera ? ({ "--cx": camera.x, "--cy": camera.y, "--z": camera.z } as CSSProperties) : undefined}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={onPointerUp}
        onClickCapture={onClickCapture}
        onClick={(e) => {
          if (!(e.target as Element).closest("[data-note]")) pinAt(spot(e));
        }}
        onKeyDown={onKeyDown}
        onFocus={(e) => {
          const note = e.target.closest("[data-note]");
          if (note && e.target.matches(":focus-visible")) show(note);
        }}
      >
        <div className="td-dots" aria-hidden="true" />
        <div className="td-world" hidden={!camera}>
          {shown.map((n) => (
            <StickyNote
              key={n.key}
              note={held?.key === n.key ? { ...n, x: held.x, y: held.y, layer: noteLayer(0, true) } : n}
              who={n.userId === meId ? "You" : n.name}
              today={today}
              canEdit={canEdit(n)}
              onToggle={(t, completed) => confirmed({ kind: completed ? "done" : "undone", todo: t, run: () => save({ todo: t.id, completed }, () => setTodoCompleted(t.id, completed)) })}
              onEdit={(t) => setDialog({ todo: t, day: t.day, userId: t.userId, at: n })}
              onAdd={() => setDialog({ day: n.day, userId: n.userId, at: n })}
              onPinKey={(e) => onPinKey(n, e)}
              onPinKeyUp={() => {
                if (held?.key === n.key) drop(n, held);
              }}
            />
          ))}
        </div>
        {shown.length === 0 && <p className="td-hint">Click anywhere to pin a todo</p>}
      </div>
      <p id="td-help" className="sr-only">
        Press Enter to add a todo, the arrow keys to move around, plus and minus to zoom, and zero to go back to your latest note.
      </p>
      {error && (
        <div className="td-error">
          <Notice kind="error">{error}</Notice>
        </div>
      )}
      {dialog && (
        <TodoDialog
          {...dialog}
          meId={meId}
          // A paused person's note can still be edited: keep them in the list so saving doesn't move it to someone else.
          assignees={manager && !assignees.some((p) => p.id === dialog.userId) ? [...assignees, { id: dialog.userId, name: notes.find((n) => n.userId === dialog.userId)?.name ?? "" }] : assignees}
          onClose={() => setDialog(null)}
          onArchive={(t) =>
            confirmed({
              kind: "archive",
              todo: t,
              run: () => {
                setDialog(null);
                save({ todo: t.id, gone: true }, () => setTodoArchived(t.id, true));
              },
            })
          }
          onSaved={(key) => {
            reveal.current = key;
            setDialog(null);
          }}
        />
      )}
      {asking && <ConfirmChange asking={asking} onClose={() => setAsking(null)} />}
    </>
  );
}
