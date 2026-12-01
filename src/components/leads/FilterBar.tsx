"use client";

import Link from "next/link";
import { useRef, useState } from "react";

export type FilterChoice = { key: string; label: string; value: string; options: { value: string; label: string }[] };

/**
 * The filters as a row of small pills over the list ("Company", "Company: Acme" once picked). Each pill is a
 * native drop-down laid over its words, so it works with the keyboard and on phones. Choosing one reloads the list.
 */
export function FilterBar({ show, q, choices, clearHref }: { show: string; q: string; choices: FilterChoice[]; clearHref?: string }) {
  const form = useRef<HTMLFormElement>(null);
  // What each pill says, updated at once on change (the page reload follows a moment later).
  const [picked, setPicked] = useState<Record<string, string>>(() => Object.fromEntries(choices.map((c) => [c.key, c.value])));
  const anySet = choices.some((c) => c.value);
  return (
    <form ref={form} action="/leads" className="lq-filters" aria-label="Filter the list">
      {show && <input type="hidden" name="show" value={show} />}
      {q && <input type="hidden" name="q" value={q} />}
      <span className="lq-filters-ic" aria-hidden="true">
        <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
          <path d="M4 6h16M7 12h10M10 18h4" />
        </svg>
      </span>
      {choices.map((c) => {
        const value = picked[c.key] ?? "";
        const text = value ? (c.options.find((o) => o.value === value)?.label ?? value) : "";
        return (
          <label key={c.key} className={`lq-fpill${value ? " is-set" : ""}`} title={value ? `${c.label}: ${text}` : undefined}>
            <span className="lq-fpill-text" aria-hidden="true">
              <span className="lq-fpill-k">{c.label}</span>
              {value && <span className="lq-fpill-v">{text}</span>}
            </span>
            <svg className="lq-fpill-chev" viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="m7 10 5 5 5-5" />
            </svg>
            <select
              name={c.key}
              aria-label={c.label}
              defaultValue={c.value}
              onChange={(e) => {
                setPicked((p) => ({ ...p, [c.key]: e.target.value }));
                form.current?.requestSubmit();
              }}
            >
              <option value="">Any {c.label.toLowerCase()}</option>
              {c.value && !c.options.some((o) => o.value === c.value) && <option value={c.value}>{c.value}</option>}
              {c.options.map((o) => (
                <option key={o.value} value={o.value}>
                  {o.label}
                </option>
              ))}
            </select>
          </label>
        );
      })}
      {anySet && clearHref && (
        <Link href={clearHref} className="lq-fclear">
          Clear filters
        </Link>
      )}
      <noscript>
        <button className="a-btn a-btn-sm">Apply</button>
      </noscript>
    </form>
  );
}
