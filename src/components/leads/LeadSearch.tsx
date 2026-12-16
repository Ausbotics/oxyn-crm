"use client";

import { usePathname, useRouter } from "next/navigation";
import { useEffect, useRef, useState, useTransition } from "react";
import { LEAD_FILTER_KEYS, leadFiltersQuery, type LeadFilters } from "@/lib/leads";

const WAIT_MS = 300;

/** Filters the list as you type: the box updates at once, the list follows after a short pause, inside a transition so typing never waits on it. */
export function LeadSearch({ f }: { f: LeadFilters }) {
  const router = useRouter();
  const path = usePathname();
  const [value, setValue] = useState(f.q);
  const [pending, startTransition] = useTransition();
  const timer = useRef<number | undefined>(undefined);
  const sent = useRef(f.q);

  // The URL changed some other way (a pill, a filter, Back): show its search.
  useEffect(() => {
    if (f.q !== sent.current) {
      sent.current = f.q;
      setValue(f.q);
    }
  }, [f.q]);
  useEffect(() => () => window.clearTimeout(timer.current), []);

  const go = (q: string) => {
    window.clearTimeout(timer.current);
    const next = q.trim().slice(0, 100);
    if (next === sent.current) return;
    sent.current = next;
    const s = leadFiltersQuery(f, { q: next, page: "" });
    startTransition(() => router.replace(s ? `${path}?${s}` : path, { scroll: false }));
  };

  return (
    <form
      className="a-search lq-search"
      action="/leads"
      role="search"
      data-tour="leads-search"
      data-pending={pending ? "" : undefined}
      aria-busy={pending}
      onSubmit={(e) => {
        e.preventDefault();
        go(value);
      }}
    >
      {f.tab !== "all" && <input type="hidden" name="show" value={f.tab} />}
      {LEAD_FILTER_KEYS.filter((k) => f[k]).map((k) => (
        <input key={k} type="hidden" name={k} value={f[k]} />
      ))}
      <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" aria-hidden="true">
        <circle cx="11" cy="11" r="6.5" />
        <path d="M20 20l-4-4" />
      </svg>
      <input
        type="search"
        name="q"
        value={value}
        onChange={(e) => {
          const q = e.target.value;
          setValue(q);
          window.clearTimeout(timer.current);
          timer.current = window.setTimeout(() => go(q), WAIT_MS);
        }}
        placeholder="Search leads"
        aria-label="Search leads by name, email or company"
        autoComplete="off"
      />
    </form>
  );
}
