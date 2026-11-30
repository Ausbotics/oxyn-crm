import Link from "next/link";
import { LEAD_FILTER_KEYS, type LeadFilterKey, type LeadFilters } from "@/lib/leads";
import type { LeadChoices } from "@/server/repositories/contracts/lead";
import { FilterBar, type FilterChoice } from "./FilterBar";
import { leadsHref } from "./lead-format";

const FILTER_LABEL: Record<LeadFilterKey, string> = {
  company: "Company",
  industry: "Industry",
  country: "Country",
  source: "Source",
  tag: "Tag",
  by: "Emailed by",
  added: "Added by",
};

/** Every filter off (used by "Clear all" and "Show all leads"). */
export const CLEAR_FILTERS = { show: "", q: "", page: "", ...Object.fromEntries(LEAD_FILTER_KEYS.map((k) => [k, ""])) };

export type Person = { id: string; name: string };

/** The filters that are on, as chips with plain-words text. */
export function activeFilters(f: LeadFilters, people: Person[], meId: string) {
  const personName = (id: string | undefined) => (id === meId ? "You" : (people.find((p) => p.id === id)?.name ?? "A former teammate"));
  return LEAD_FILTER_KEYS.filter((k) => f[k]).map((k) => ({ key: k, text: `${FILTER_LABEL[k]}: ${k === "by" || k === "added" ? personName(f[k]) : f[k]}` }));
}

/** The filter chips and drop-downs. Shown in the side column on wide screens and in a folding panel on narrow ones. */
export function LeadFilterPanel({ f, choices, people, meId }: { f: LeadFilters; choices: LeadChoices; people: Person[]; meId: string }) {
  const chips = activeFilters(f, people, meId);
  const opts = (xs: string[]) => xs.map((v) => ({ value: v, label: v }));
  const teammates = people.map((p) => ({ value: p.id, label: p.id === meId ? "You" : p.name }));
  const picks: FilterChoice[] = [
    { key: "company", label: "Company", value: f.company ?? "", options: opts(choices.companies) },
    { key: "industry", label: "Industry", value: f.industry ?? "", options: opts(choices.industries) },
    { key: "country", label: "Country", value: f.country ?? "", options: opts(choices.countries) },
    { key: "source", label: "Source", value: f.source ?? "", options: opts(choices.sources) },
    { key: "tag", label: "Tag", value: f.tag ?? "", options: opts(choices.tags) },
    { key: "by", label: "Emailed by", value: f.by ?? "", options: teammates },
    { key: "added", label: "Added by", value: f.added ?? "", options: teammates },
  ];
  return (
    <>
      {chips.length > 0 && (
        <div className="lq-chips">
          {chips.map((c) => (
            <span className="a-chip lq-fchip" key={c.key}>
              {c.text}
              <Link href={leadsHref(f, { [c.key]: "", page: "" })} className="a-chip-x lq-x" aria-label={`Remove ${c.text}`} data-tip="Remove">
                ×
              </Link>
            </span>
          ))}
          <Link href={leadsHref(f, CLEAR_FILTERS)} className="a-link a-cap lq-clear">
            Clear all
          </Link>
        </div>
      )}
      <FilterBar show={f.tab === "all" ? "" : f.tab} q={f.q} choices={picks} />
    </>
  );
}
