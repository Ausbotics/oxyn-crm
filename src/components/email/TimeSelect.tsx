"use client";

import { useEffect, useId, useMemo, useRef, useState, type KeyboardEvent } from "react";

/** "9:30 AM" for a minute of the day, in the browser's locale. */
function label(minutes: number): string {
  return new Date(2000, 0, 1, Math.floor(minutes / 60), minutes % 60).toLocaleTimeString(undefined, { hour: "numeric", minute: "2-digit" });
}

/**
 * Reads a typed time as minutes since midnight: "9", "9:45", "945", "0945", "21:15", "9.45pm", "9 am", "12a".
 * Without am/pm it is read as 24-hour. Null when it isn't a time.
 */
export function parseTime(text: string): number | null {
  const t = text.trim().toLowerCase().replace(/\s+/g, "");
  const m = /^(\d{1,2})(?:[:.h]?(\d{2}))?(a|am|p|pm)?$/.exec(t) ?? /^(\d)(\d{2})(a|am|p|pm)?$/.exec(t);
  if (!m) return null;
  let h = Number(m[1]);
  const min = m[2] ? Number(m[2]) : 0;
  const half = m[3]?.[0];
  if (min > 59) return null;
  if (half) {
    if (h < 1 || h > 12) return null;
    h = (h % 12) + (half === "p" ? 12 : 0);
  } else if (h > 23) return null;
  return h * 60 + min;
}

/**
 * A time field you can type into or pick from: the list has a fixed height, scrolls inside and opens on the
 * chosen time; typing moves it to the nearest time. Times before `min` (minutes of the day) can't be chosen.
 */
export function TimeSelect({
  value,
  onChange,
  min = null,
  step = 30,
}: {
  /** Minutes since midnight. */
  value: number;
  onChange: (minutes: number) => void;
  min?: number | null;
  step?: number;
}) {
  const [open, setOpen] = useState(false);
  const [text, setText] = useState<string | null>(null);
  const [active, setActive] = useState<number | null>(null);
  const root = useRef<HTMLDivElement>(null);
  const input = useRef<HTMLInputElement>(null);
  const list = useRef<HTMLDivElement>(null);
  const listId = useId();

  // Every step of the day, plus the chosen time if it is off the grid (typed, or set elsewhere).
  const options = useMemo(() => {
    const all = Array.from({ length: Math.ceil(1440 / step) }, (_, i) => i * step);
    if (!all.includes(value)) all.push(value);
    return all.sort((a, b) => a - b);
  }, [step, value]);

  const allowed = (m: number) => min === null || m >= min;
  const typed = text === null ? null : parseTime(text);
  const bad = (text !== null && text.trim() !== "" && (typed === null || !allowed(typed))) || (text === null && !allowed(value));

  /** Scrolls the list so the option for `m` (or the nearest one) is in the middle. */
  function reveal(m: number, center = true) {
    const nearest = options.reduce((best, o) => (Math.abs(o - m) < Math.abs(best - m) ? o : best), options[0]);
    setActive(nearest);
    requestAnimationFrame(() => {
      const el = list.current?.querySelector<HTMLElement>(`[data-m="${nearest}"]`);
      if (!el || !list.current) return;
      if (center) list.current.scrollTop = el.offsetTop - list.current.clientHeight / 2 + el.offsetHeight / 2;
      else el.scrollIntoView({ block: "nearest" });
    });
  }

  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => {
      if (root.current && !root.current.contains(e.target as Node)) close(true);
    };
    document.addEventListener("mousedown", onDown);
    return () => document.removeEventListener("mousedown", onDown);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, text]);

  function openList() {
    if (open) return;
    setOpen(true);
    reveal(value);
  }

  /** Closes the list; with `commit`, a valid typed time is kept, anything else goes back to the chosen time. */
  function close(commit: boolean) {
    if (commit && typed !== null && allowed(typed)) onChange(typed);
    setText(null);
    setOpen(false);
    setActive(null);
  }

  function choose(m: number) {
    if (!allowed(m)) return;
    onChange(m);
    setText(null);
    setOpen(false);
    setActive(null);
  }

  function onKey(e: KeyboardEvent<HTMLInputElement>) {
    if (e.key === "Escape") {
      if (!open && text === null) return;
      // Close the list only, not the modal around it.
      e.preventDefault();
      e.stopPropagation();
      close(false);
      return;
    }
    if (e.key === "Enter") {
      e.preventDefault();
      if (text !== null && typed !== null) close(true);
      else if (open && active !== null) choose(active);
      else openList();
      return;
    }
    if (e.key === "ArrowDown" || e.key === "ArrowUp") {
      e.preventDefault();
      if (!open) return openList();
      const usable = options.filter(allowed);
      if (!usable.length) return;
      const at = active === null ? -1 : usable.indexOf(active);
      const next = usable[Math.min(usable.length - 1, Math.max(0, at + (e.key === "ArrowDown" ? 1 : -1)))];
      setText(null);
      reveal(next, false);
    }
  }

  return (
    <div className="tsel" ref={root}>
      <div className="tsel-trigger" data-open={open || undefined} data-bad={bad || undefined} onClick={() => input.current?.focus()}>
        <svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true" focusable="false">
          <circle cx="12" cy="12" r="8.5" fill="none" stroke="currentColor" strokeWidth="1.8" />
          <path d="M12 7.5V12l3 2" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
        <input
          ref={input}
          className="tsel-input"
          role="combobox"
          aria-label="Time"
          aria-expanded={open}
          aria-controls={listId}
          aria-autocomplete="list"
          aria-activedescendant={open && active !== null ? `${listId}-${active}` : undefined}
          aria-invalid={bad || undefined}
          inputMode="text"
          autoComplete="off"
          spellCheck={false}
          placeholder="e.g. 9:30 AM"
          value={text ?? label(value)}
          onFocus={(e) => {
            e.currentTarget.select();
            openList();
          }}
          onChange={(e) => {
            setText(e.target.value);
            if (!open) setOpen(true);
            const m = parseTime(e.target.value);
            if (m !== null) reveal(m);
          }}
          onBlur={() => close(true)}
          onKeyDown={onKey}
        />
        <button
          type="button"
          className="tsel-caret-btn"
          tabIndex={-1}
          aria-label={open ? "Hide times" : "Show times"}
          onMouseDown={(e) => e.preventDefault()}
          onClick={(e) => {
            e.stopPropagation();
            if (open) close(true);
            else {
              input.current?.focus();
              openList();
            }
          }}
        >
          <svg className="tsel-caret" viewBox="0 0 12 12" width="10" height="10" aria-hidden="true" focusable="false">
            <path d="M2.5 4.5L6 8l3.5-3.5" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        </button>
      </div>

      {bad && text !== null && (
        <p className="tsel-hint" role="status">
          {typed === null ? "Type a time like 9:30 AM or 14:30." : "That time has already passed today."}
        </p>
      )}

      <div className="tsel-list" id={listId} role="listbox" aria-label="Times" ref={list} hidden={!open}>
        {options.map((m) => {
          const selected = m === value;
          return (
            <div
              key={m}
              id={`${listId}-${m}`}
              data-m={m}
              role="option"
              aria-selected={selected}
              aria-disabled={!allowed(m) || undefined}
              data-active={active === m || undefined}
              className="tsel-opt"
              // Keep focus in the field so its blur doesn't run before the pick.
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => choose(m)}
              onMouseEnter={() => allowed(m) && setActive(m)}
            >
              {label(m)}
              {selected && (
                <svg viewBox="0 0 24 24" width="14" height="14" aria-hidden="true" focusable="false">
                  <path d="M5 12.5l4.5 4.5L19 7" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" />
                </svg>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
