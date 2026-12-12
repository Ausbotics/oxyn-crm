"use client";

import { usePathname, useRouter } from "next/navigation";
import { useEffect, useRef, useState, useTransition } from "react";
import { companiesQuery, type CompanyFilters } from "./company-filters";

const WAIT_MS = 300;

/** The companies search box, built like the leads one: the box updates at once, the list follows after a short pause in a transition. */
export function CompanySearch({ f }: { f: CompanyFilters }) {
  const router = useRouter();
  const path = usePathname();
  const [value, setValue] = useState(f.q);
  const [pending, startTransition] = useTransition();
  const timer = useRef<number | undefined>(undefined);
  const sent = useRef(f.q);

  // The URL changed some other way (a filter, Clear, Back): show its search.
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
    const s = companiesQuery(f, { q: next, page: "" });
    startTransition(() => router.replace(s ? `${path}?${s}` : path, { scroll: false }));
  };

  return (
    <form
      className="a-search lq-search"
      action="/companies"
      role="search"
      data-pending={pending ? "" : undefined}
      aria-busy={pending}
      onSubmit={(e) => {
        e.preventDefault();
        go(value);
      }}
    >
      {f.industry && <input type="hidden" name="industry" value={f.industry} />}
      {f.size && <input type="hidden" name="size" value={f.size} />}
      {f.country && <input type="hidden" name="country" value={f.country} />}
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
        placeholder="Search companies"
        aria-label="Search companies by name or domain"
        autoComplete="off"
      />
    </form>
  );
}
