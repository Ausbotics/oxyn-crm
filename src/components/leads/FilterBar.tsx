"use client";

import { Select } from "@/components/Select";
import Link from "next/link";
import { useRef, useState } from "react";

export type FilterChoice = { key: string; label: string; value: string; options: { value: string; label: string }[] };

/** Filter pills that submit a GET form to `action` (the leads list unless given), keeping the current search. */
export function FilterBar({ show, q, choices, clearHref, action = "/leads" }: { show: string; q: string; choices: FilterChoice[]; clearHref?: string; action?: string }) {
  const form = useRef<HTMLFormElement>(null);
  const [picked, setPicked] = useState<Record<string, string>>(() => Object.fromEntries(choices.map((c) => [c.key, c.value])));
  const anySet = choices.some((c) => c.value);
  return (
    <form ref={form} action={action} className="lq-filters" aria-label="Filter the list">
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
          <Select
            key={c.key}
            name={c.key}
            aria-label={c.label}
            className={`lq-fpill${value ? " is-set" : ""}`}
            title={value ? `${c.label}: ${text}` : undefined}
            value={value}
            menuMinWidth={200}
            searchPlaceholder={`Find a ${c.label.toLowerCase()}…`}
            onChange={(v) => {
              setPicked((p) => ({ ...p, [c.key]: v }));
              form.current?.requestSubmit();
            }}
            options={[
              { value: "", label: `Any ${c.label.toLowerCase()}` },
              ...(c.value && !c.options.some((o) => o.value === c.value) ? [{ value: c.value, label: c.value }] : []),
              ...c.options,
            ]}
            trigger={() => (
              <>
                <span className="lq-fpill-text" aria-hidden="true">
                  <span className="lq-fpill-k">{c.label}</span>
                  {value && <span className="lq-fpill-v">{text}</span>}
                </span>
                <svg className="lq-fpill-chev" viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <path d="m7 10 5 5 5-5" />
                </svg>
              </>
            )}
          />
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
