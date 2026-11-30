"use client";

import { useRef, useState, type KeyboardEvent } from "react";
import { splitTags } from "./lead-format";

/** Tags as little chips: type and press comma or Enter to add, Backspace to take the last one off. */
export function TagInput({ idPrefix, value, onChange, suggestions = [] }: { idPrefix: string; value: string; onChange: (v: string) => void; suggestions?: string[] }) {
  const id = `${idPrefix}-tags`;
  const [draft, setDraft] = useState("");
  const input = useRef<HTMLInputElement>(null);
  const chips = splitTags(value);
  const write = (list: string[]) => onChange(list.join(", "));
  const add = (raw: string) => {
    const next = [...chips];
    for (const t of splitTags(raw)) if (!next.some((c) => c.toLowerCase() === t.toLowerCase())) next.push(t);
    write(next);
    setDraft("");
  };
  const onKey = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "Enter" || e.key === ",") {
      e.preventDefault(); // Enter here adds a tag; it doesn't save the lead
      if (draft.trim()) add(draft);
    } else if (e.key === "Backspace" && !draft && chips.length) {
      write(chips.slice(0, -1));
    }
  };
  const left = suggestions.filter((s) => !chips.some((c) => c.toLowerCase() === s.toLowerCase()));
  return (
    <div className="field">
      <label htmlFor={id}>Tags</label>
      <div className="lf-tags input" onClick={() => input.current?.focus()}>
        {chips.map((c) => (
          <span className="lf-chip" key={c}>
            {c}
            <button type="button" aria-label={`Remove ${c}`} onClick={() => write(chips.filter((x) => x !== c))}>
              <svg viewBox="0 0 24 24" width="12" height="12" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" aria-hidden="true">
                <path d="M6 6l12 12M18 6L6 18" />
              </svg>
            </button>
          </span>
        ))}
        <input
          ref={input}
          id={id}
          className="lf-tag-input"
          value={draft}
          maxLength={40}
          autoComplete="off"
          list={left.length ? `${id}-list` : undefined}
          placeholder={chips.length ? "" : "warm, saas"}
          aria-describedby={`${id}-hint`}
          onChange={(e) => {
            // Picking a suggestion from the list fills the box with exactly that tag: add it straight away.
            const v = e.target.value;
            const hit = left.find((s) => s === v);
            const kind = (e.nativeEvent as InputEvent).inputType;
            if (hit && (kind === undefined || kind === "insertReplacementText")) add(hit);
            else if (v.includes(",")) add(v);
            else setDraft(v);
          }}
          onKeyDown={onKey}
          onBlur={() => draft.trim() && add(draft)}
        />
      </div>
      <datalist id={`${id}-list`}>
        {left.map((s) => (
          <option key={s} value={s} />
        ))}
      </datalist>
      <span className="hint" id={`${id}-hint`}>Type a tag and press comma or Enter.</span>
    </div>
  );
}
