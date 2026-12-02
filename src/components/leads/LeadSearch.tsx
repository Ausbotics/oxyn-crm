import { LEAD_FILTER_KEYS, type LeadFilters } from "@/lib/leads";

/** The search box. It keeps the tab and filters that are on. */
export function LeadSearch({ f }: { f: LeadFilters }) {
  // Keyed on the search in the address, so the box follows "Show all leads" and back / forward.
  return (
    <form key={f.q} className="a-search lq-search" action="/leads" role="search" data-tour="leads-search">
      {f.tab !== "all" && <input type="hidden" name="show" value={f.tab} />}
      {LEAD_FILTER_KEYS.filter((k) => f[k]).map((k) => (
        <input key={k} type="hidden" name={k} value={f[k]} />
      ))}
      <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" aria-hidden="true">
        <circle cx="11" cy="11" r="6.5" />
        <path d="M20 20l-4-4" />
      </svg>
      <input type="search" name="q" defaultValue={f.q} placeholder="Search leads" aria-label="Search leads by name, email or company" />
    </form>
  );
}
