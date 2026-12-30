import type { CSSProperties, KeyboardEvent } from "react";
import { IconArchiveOff, IconPencil, IconPlus } from "@tabler/icons-react";
import type { Note, Todo } from "./notes";

type Props = {
  note: Note;
  who: string;
  today: string;
  canEdit: boolean;
  archived?: boolean;
  /** An older note in a pile: a blank sheet under the latest one. */
  under?: boolean;
  /** How many notes are in the pile this one is on top of. */
  pile?: number;
  /** Being moved right now, so it has to follow the pointer without a transition. */
  moving?: boolean;
  selected?: boolean;
  onToggle?: (t: Todo, completed: boolean) => void;
  onEdit?: (t: Todo) => void;
  /** Archived notes only. */
  onRestore?: (t: Todo) => void;
  onAdd?: () => void;
  /** Arrow keys on the pin move the note, for people who can't drag. */
  onPinKey?: (e: KeyboardEvent) => void;
  onPinKeyUp?: () => void;
};

export function StickyNote({ note: n, who, today, canEdit, archived = false, under = false, pile = 1, moving = false, selected = false, onToggle, onEdit, onRestore, onAdd, onPinKey, onPinKeyUp }: Props) {
  const left = n.todos.filter((t) => !t.completed).length;
  const late = n.day < today && left > 0;
  return (
    <article
      className="td-note"
      data-note={n.key}
      data-hue={n.hue}
      data-mine={(canEdit && !archived) || undefined}
      data-under={under || undefined}
      data-moving={moving || undefined}
      inert={under}
      data-selected={selected || undefined}
      style={{ "--tilt": `${n.tilt}deg`, "--shade": `${n.shade}%`, "--layer": n.layer, "--x": n.x, "--y": n.y } as CSSProperties}
      aria-label={`${who}, ${n.label}`}
    >
      {canEdit && onPinKey ? (
        <button type="button" className="td-pin" aria-label={`Move the note for ${who}, ${n.label}, with the arrow keys`} onKeyDown={onPinKey} onKeyUp={onPinKeyUp} onBlur={onPinKeyUp} />
      ) : (
        <span className="td-pin" aria-hidden="true" />
      )}
      <div className="td-note-head">
        <h2>{who}</h2>
        <span className="td-day">{n.label}</span>
      </div>
      <ul className="td-list">
        {n.todos.map((t) => (
          <li key={t.id} className="td-item" data-done={t.completed || undefined}>
            {canEdit && onToggle ? (
              <button type="button" role="checkbox" aria-checked={t.completed} className="td-title" onClick={() => onToggle(t, !t.completed)}>
                <span className="td-text">{t.title}</span>
              </button>
            ) : (
              <span className="td-title">
                {t.completed && <span className="sr-only">Done: </span>}
                <span className="td-text">{t.title}</span>
              </span>
            )}
            {canEdit && onEdit && (
              <button type="button" className="td-icon" title="Edit" aria-label={`Edit: ${t.title}`} onClick={() => onEdit(t)}>
                <IconPencil size="1.1em" stroke={1.8} />
              </button>
            )}
            {canEdit && onRestore && (
              <button type="button" className="td-icon" title="Restore" aria-label={`Restore: ${t.title}`} onClick={() => onRestore(t)}>
                <IconArchiveOff size="1.1em" stroke={1.8} />
              </button>
            )}
          </li>
        ))}
      </ul>
      {!archived && (
        <div className="td-note-foot">
          <span className={late ? "td-late" : undefined}>{left === 0 ? "All done" : `${left} ${late ? "overdue" : "to do"}`}{pile > 1 && ` · ${pile} notes`}</span>
          {canEdit && onAdd && (
            <button type="button" className="td-icon" title="Add to this note" aria-label={`Add a todo for ${who}, ${n.label}`} onClick={onAdd}>
              <IconPlus size="1.1em" stroke={2} />
            </button>
          )}
        </div>
      )}
    </article>
  );
}
