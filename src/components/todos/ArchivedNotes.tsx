"use client";

import { useOptimistic, useState, useTransition } from "react";
import { setTodoArchived, type TodoState } from "@/app/todo-actions";
import { Notice } from "@/components/ui";
import { ConfirmChange, type Asking } from "./ConfirmChange";
import { StickyNote } from "./StickyNote";
import type { Note, Todo } from "./notes";

export function ArchivedNotes({ notes, today, meId, manager }: { notes: Note[]; today: string; meId: string; manager: boolean }) {
  const [shown, restored] = useOptimistic(notes, (now, id: string) => now.map((n) => ({ ...n, todos: n.todos.filter((t) => t.id !== id) })).filter((n) => n.todos.length > 0));
  const [error, setError] = useState("");
  const [, start] = useTransition();
  const [asking, setAsking] = useState<Asking | null>(null);
  const restore = (t: Todo) => {
    setError("");
    start(async () => {
      restored(t.id);
      const r = await setTodoArchived(t.id, false).catch((): TodoState => ({ error: "Couldn't save just now. Please try again." }));
      if (r.error) setError(r.error);
    });
  };
  return (
    <>
      {error && <Notice kind="error">{error}</Notice>}
      <div className="td-archive">
        {[...shown].reverse().map((n) => (
          <StickyNote
            key={n.key}
            note={n}
            who={n.userId === meId ? "You" : n.name}
            today={today}
            canEdit={manager || n.userId === meId}
            archived
            onRestore={(t) => (t.userId === meId ? restore(t) : setAsking({ kind: "restore", todo: t, name: n.name, run: () => restore(t) }))}
          />
        ))}
      </div>
      {asking && <ConfirmChange asking={asking} onClose={() => setAsking(null)} />}
    </>
  );
}
