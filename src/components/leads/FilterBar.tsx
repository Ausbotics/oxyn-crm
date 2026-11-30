"use client";

import { useRef } from "react";

export type FilterChoice = { key: string; label: string; value: string; options: { value: string; label: string }[] };

/** The dropdown filters. Choosing one reloads the list straight away; no button to press. */
export function FilterBar({ show, q, choices }: { show: string; q: string; choices: FilterChoice[] }) {
  const form = useRef<HTMLFormElement>(null);
  return (
    <form ref={form} action="/leads" className="lq-filters" aria-label="Narrow the list">
      {show && <input type="hidden" name="show" value={show} />}
      {q && <input type="hidden" name="q" value={q} />}
      {choices.map((c) => (
        <label key={c.key} className="lq-pick">
          <span className="sr-only">{c.label}</span>
          <select name={c.key} className="lq-select" defaultValue={c.value} onChange={() => form.current?.requestSubmit()}>
            <option value="">{c.label}</option>
            {c.value && !c.options.some((o) => o.value === c.value) && <option value={c.value}>{c.value}</option>}
            {c.options.map((o) => (
              <option key={o.value} value={o.value}>
                {o.label}
              </option>
            ))}
          </select>
        </label>
      ))}
      <noscript>
        <button className="a-btn a-btn-sm">Apply</button>
      </noscript>
    </form>
  );
}
