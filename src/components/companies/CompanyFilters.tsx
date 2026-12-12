"use client";

import { usePathname, useRouter } from "next/navigation";
import { useEffect, useRef, useState, useTransition } from "react";

const WAIT_MS = 300;

/**
 * Search and country for the companies list. Both change the URL inside one transition, so the
 * box keeps up with typing while the list follows after a short pause; the bar dims while it loads.
 */
export function CompanyFilters({ q, country, countries }: { q: string; country: string; countries: { value: string; n: number }[] }) {
  const router = useRouter();
  const path = usePathname();
  const [text, setText] = useState(q);
  const [pending, startTransition] = useTransition();
  const timer = useRef<number | undefined>(undefined);
  const sent = useRef({ q, country });

  // The URL changed some other way (Back, a link): show what it says.
  useEffect(() => {
    if (q !== sent.current.q) setText(q);
    sent.current = { q, country };
  }, [q, country]);
  useEffect(() => () => window.clearTimeout(timer.current), []);

  const go = (next: { q?: string; country?: string }) => {
    window.clearTimeout(timer.current);
    const want = { q: (next.q ?? sent.current.q).trim().slice(0, 100), country: next.country ?? sent.current.country };
    if (want.q === sent.current.q && want.country === sent.current.country) return;
    sent.current = want;
    const sp = new URLSearchParams();
    if (want.q) sp.set("q", want.q);
    if (want.country) sp.set("country", want.country);
    const s = sp.toString();
    startTransition(() => router.replace(s ? `${path}?${s}` : path, { scroll: false }));
  };

  const known = !country || countries.some((c) => c.value === country);

  return (
    <div className="co-filters" data-pending={pending ? "" : undefined} aria-busy={pending}>
      <form
        className="a-search co-search"
        action="/companies"
        role="search"
        onSubmit={(e) => {
          e.preventDefault();
          go({ q: text });
        }}
      >
        {country && <input type="hidden" name="country" value={country} />}
        <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" aria-hidden="true">
          <circle cx="11" cy="11" r="6.5" />
          <path d="M20 20l-4-4" />
        </svg>
        <input
          type="search"
          name="q"
          value={text}
          onChange={(e) => {
            const v = e.target.value;
            setText(v);
            window.clearTimeout(timer.current);
            timer.current = window.setTimeout(() => go({ q: v }), WAIT_MS);
          }}
          placeholder="Search by name or domain"
          aria-label="Search companies by name or domain"
          autoComplete="off"
        />
      </form>
      <label className="co-country">
        <span className="sr-only">Country</span>
        <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <circle cx="12" cy="12" r="8.5" />
          <path d="M3.5 12h17M12 3.5c2.4 2.4 3.5 5.2 3.5 8.5s-1.1 6.1-3.5 8.5c-2.4-2.4-3.5-5.2-3.5-8.5s1.1-6.1 3.5-8.5z" />
        </svg>
        <select value={country} onChange={(e) => go({ country: e.target.value })} aria-label="Filter by country">
          <option value="">All countries</option>
          {!known && <option value={country}>{country}</option>}
          {countries.map((c) => (
            <option key={c.value} value={c.value}>
              {c.value} ({c.n.toLocaleString("en-GB")})
            </option>
          ))}
        </select>
      </label>
      {(q || country) && (
        <button
          type="button"
          className="a-btn a-btn-sm a-btn-ghost co-clear"
          onClick={() => {
            setText("");
            go({ q: "", country: "" });
          }}
        >
          Clear
        </button>
      )}
    </div>
  );
}
