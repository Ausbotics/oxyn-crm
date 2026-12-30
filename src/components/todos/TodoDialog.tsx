"use client";

import { IconArchive } from "@tabler/icons-react";
import { useActionState, useEffect, useRef, useState } from "react";
import { createTodo, updateTodo, type TodoState } from "@/app/todo-actions";
import { FormModal, FormRow } from "@/components/FormModal";
import { Select } from "@/components/Select";
import { TODO_MAX } from "@/lib/todos";
import type { Point } from "./camera";
import { noteKey, type Person, type Todo } from "./notes";

type Props = { todo?: Todo; day: string; userId: string; at: Point; meId: string; assignees: Person[]; onClose: () => void; onArchive: (todo: Todo) => void; onSaved: (noteKey: string) => void };

/** Add a todo, or change one when `todo` is given. `at` is where to pin a note that person and day don't have yet. `assignees` is
    empty for members, who only write their own. */
export function TodoDialog({ todo, day, userId, at, meId, assignees, onClose, onArchive, onSaved }: Props) {
  const [state, action] = useActionState<TodoState, FormData>(todo ? updateTodo.bind(null, todo.id) : createTodo, {});
  // Controlled, so what was typed is still there when saving fails.
  const [title, setTitle] = useState(todo?.title ?? "");
  const [on, setOn] = useState(day);
  const [owner, setOwner] = useState(userId);
  // showModal, which has run by now, focuses the close button and ignores autoFocus.
  const titleInput = useRef<HTMLInputElement>(null);
  useEffect(() => titleInput.current?.focus(), []);
  useEffect(() => {
    if (state.saved) onSaved(noteKey(owner, on));
  }, [state.saved]); // eslint-disable-line react-hooks/exhaustive-deps -- once per save

  const when = (
    <div className="field">
      <label htmlFor="td-day">
        Day <span className="req" aria-hidden="true">*</span>
      </label>
      <input id="td-day" name="day" type="date" className="input" value={on} onChange={(e) => setOn(e.target.value)} required />
    </div>
  );

  return (
    <FormModal open onClose={onClose} title={todo ? "Edit todo" : "New todo"} action={action} submitLabel={todo ? "Save changes" : "Add todo"} pendingText="Saving…" error={state.error}>
      <input type="hidden" name="x" value={at.x} />
      <input type="hidden" name="y" value={at.y} />
      <div className="form-main">
        <div className="field">
          <label htmlFor="td-title">
            What needs doing? <span className="req" aria-hidden="true">*</span>
          </label>
          <input ref={titleInput} id="td-title" name="title" className="input" value={title} onChange={(e) => setTitle(e.target.value)} maxLength={TODO_MAX} required autoComplete="off" />
        </div>
        {assignees.length > 0 ? (
          <FormRow>
            {when}
            <div className="field">
              <label htmlFor="td-user">Who for</label>
              <Select id="td-user" name="userId" className="input" value={owner} onChange={setOwner} options={assignees.map((p) => ({ value: p.id, label: p.id === meId ? `${p.name} (you)` : p.name }))} />
            </div>
          </FormRow>
        ) : (
          when
        )}
        {todo && (
          <button type="button" className="btn btn-quiet td-put-away" onClick={() => onArchive(todo)}>
            <IconArchive size={16} stroke={1.8} aria-hidden="true" /> Archive this todo
          </button>
        )}
      </div>
    </FormModal>
  );
}
