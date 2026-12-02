"use client";

import { useId, useLayoutEffect, useMemo, useRef, useState, type CSSProperties, type KeyboardEvent } from "react";

const MAX_SHOWN = 8;
const GAP = 6; // space between the input and the list, as in search.css

type Props = {
  /** Input id (the label points at it). */
  id: string;
  /** The form field name, so the value submits with the form. */
  name?: string;
  label: string;
  value: string;
  onChange: (next: string) => void;
  /** Known values to search through, e.g. the companies already in the lead list. */
  suggestions?: string[];
  placeholder?: string;
  hint?: string;
  disabled?: boolean;
  maxLength?: number;
  autoComplete?: string;
};

/**
 * A search field: as you type it lists the matching known values under the input. Works with the
 * keyboard (arrow keys, Enter, Escape) and with the mouse. The typed text is always kept, so a new
 * value that is not in the list can still be entered.
 */
export function SearchBar({ id, name, label, value, onChange, suggestions = [], placeholder, hint, disabled, maxLength = 300, autoComplete = "off" }: Props) {
  const listId = useId();
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(-1);
  const box = useRef<HTMLDivElement>(null);
  const list = useRef<HTMLUListElement>(null);
  // Where the list goes: under the input, or above it when there is no room below. `room` caps its height.
  const [place, setPlace] = useState<{ up: boolean; room: number } | null>(null);

  const matches = useMemo(() => {
    const q = value.trim().toLowerCase();
    if (!q) return [];
    return suggestions.filter((s) => s.toLowerCase().includes(q) && s.toLowerCase() !== q).slice(0, MAX_SHOWN);
  }, [value, suggestions]);

  const showing = open && !disabled && matches.length > 0;
  const hintId = hint ? `${id}-hint` : undefined;

  // The list sits inside the form's scrolling area, so near the bottom of it the list would be cut off.
  // Measure the room above and below the input (inside that area, or the window) and use the bigger side.
  useLayoutEffect(() => {
    const input = box.current;
    const ul = list.current;
    if (!showing || !input || !ul) {
      setPlace(null);
      return;
    }
    const area = input.closest<HTMLElement>(".modal-body");
    const measure = () => {
      const r = input.getBoundingClientRect();
      const a = area?.getBoundingClientRect();
      const below = Math.min(a?.bottom ?? Infinity, window.innerHeight) - r.bottom - GAP;
      const above = r.top - Math.max(a?.top ?? 0, 0) - GAP;
      const need = ul.scrollHeight + 2; // the list's full height, its border included
      const up = need > below && above > below;
      const room = Math.max(96, Math.floor(up ? above : below));
      setPlace((p) => (p && p.up === up && p.room === room ? p : { up, room }));
    };
    measure();
    window.addEventListener("resize", measure);
    area?.addEventListener("scroll", measure, { passive: true });
    return () => {
      window.removeEventListener("resize", measure);
      area?.removeEventListener("scroll", measure);
    };
  }, [showing, matches.length]);

  const pick = (choice: string) => {
    onChange(choice);
    setOpen(false);
    setActive(-1);
  };

  const onKeyDown = (e: KeyboardEvent<HTMLInputElement>) => {
    if (!showing) return;
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setActive((i) => (i + 1) % matches.length);
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setActive((i) => (i <= 0 ? matches.length - 1 : i - 1));
    } else if (e.key === "Enter" && active >= 0) {
      e.preventDefault(); // pick the highlighted match instead of submitting the form
      pick(matches[active]);
    } else if (e.key === "Escape") {
      setOpen(false);
      setActive(-1);
    }
  };

  return (
    <div className="field sbar">
      <label htmlFor={id}>{label}</label>
      <div className="sbar-box" ref={box}>
        <svg className="sbar-ic" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
          <circle cx="11" cy="11" r="7" />
          <path d="m20 20-3.5-3.5" />
        </svg>
        <input
          id={id}
          name={disabled ? undefined : name}
          type="text"
          className="input sbar-input"
          value={value}
          disabled={disabled}
          maxLength={maxLength}
          placeholder={placeholder}
          autoComplete={autoComplete}
          role="combobox"
          aria-autocomplete="list"
          aria-expanded={showing}
          aria-controls={showing ? listId : undefined}
          aria-activedescendant={showing && active >= 0 ? `${listId}-${active}` : undefined}
          aria-describedby={hintId}
          onChange={(e) => {
            onChange(e.target.value);
            setOpen(true);
            setActive(-1);
          }}
          onFocus={() => setOpen(true)}
          onBlur={() => {
            setOpen(false);
            setActive(-1);
          }}
          onKeyDown={onKeyDown}
        />
        {showing && (
          <ul
            ref={list}
            id={listId}
            role="listbox"
            aria-label={`${label} matches`}
            className="sbar-list"
            data-up={place?.up ? "" : undefined}
            style={place ? ({ "--sbar-room": `${place.room}px` } as CSSProperties) : undefined}
          >
            {matches.map((m, i) => (
              <li
                key={m}
                id={`${listId}-${i}`}
                role="option"
                aria-selected={i === active}
                className={`sbar-opt${i === active ? " is-active" : ""}`}
                // mousedown (not click) so the input keeps focus and the blur doesn't close the list first
                onMouseDown={(e) => {
                  e.preventDefault();
                  pick(m);
                }}
                onMouseEnter={() => setActive(i)}
              >
                {m}
              </li>
            ))}
          </ul>
        )}
      </div>
      {hint && (
        <span className="hint" id={hintId}>
          {hint}
        </span>
      )}
    </div>
  );
}
