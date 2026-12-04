import { LEAD_FILTER_KEYS, LEAD_STAGES, STAGE_LABEL, leadFiltersQuery, type LeadFilterKey, type LeadFilters } from "@/lib/leads";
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
  stage: "Stage",
};

/** Every filter off (used by "Clear all" and "Show all leads"). */
export const CLEAR_FILTERS = { show: "", q: "", page: "", ...Object.fromEntries(LEAD_FILTER_KEYS.map((k) => [k, ""])) };

export type Person = { id: string; name: string };

/** What a teammate who has left the organization is called (their id is still in the address). */
const FORMER_TEAMMATE = "A former teammate";

/** The filters that are on, as chips with plain-words text. */
export function activeFilters(f: LeadFilters, people: Person[], meId: string) {
  const personName = (id: string | undefined) => (id === meId ? "You" : (people.find((p) => p.id === id)?.name ?? FORMER_TEAMMATE));
  return LEAD_FILTER_KEYS.filter((k) => f[k]).map((k) => ({ key: k, text: `${FILTER_LABEL[k]}: ${k === "by" || k === "added" ? personName(f[k]) : k === "stage" ? (STAGE_LABEL[f[k] as keyof typeof STAGE_LABEL] ?? f[k]) : f[k]}` }));
}

/** The filter pills over the list. "Clear filters" keeps the tab and the search. */
export function LeadFilterPanel({ f, choices, people, meId }: { f: LeadFilters; choices: LeadChoices; people: Person[]; meId: string }) {
  const opts = (xs: string[]) => xs.map((v) => ({ value: v, label: v }));
  const teammates = people.map((p) => ({ value: p.id, label: p.id === meId ? "You" : p.name }));
  // A filter on someone who has left isn't in the list; keep it picked, under a plain name rather than their id.
  const teammatesFor = (id: string | undefined) => (id && !teammates.some((t) => t.value === id) ? [...teammates, { value: id, label: FORMER_TEAMMATE }] : teammates);
  const picks: FilterChoice[] = [
    { key: "company", label: "Company", value: f.company ?? "", options: opts(choices.companies) },
    { key: "industry", label: "Industry", value: f.industry ?? "", options: opts(choices.industries) },
    { key: "country", label: "Country", value: f.country ?? "", options: opts(choices.countries) },
    { key: "source", label: "Source", value: f.source ?? "", options: opts(choices.sources) },
    { key: "tag", label: "Tag", value: f.tag ?? "", options: opts(choices.tags) },
    { key: "stage", label: "Stage", value: f.stage ?? "", options: LEAD_STAGES.map((v) => ({ value: v, label: STAGE_LABEL[v] })) },
    { key: "by", label: "Emailed by", value: f.by ?? "", options: teammatesFor(f.by) },
    { key: "added", label: "Added by", value: f.added ?? "", options: teammatesFor(f.added) },
  ];
  // Keyed on the filters in the address, so the pills start over when they change from outside (Clear filters, back, forward).
  return <FilterBar key={leadFiltersQuery({ ...f, page: 1 })} show={f.tab === "all" ? "" : f.tab} q={f.q} choices={picks} clearHref={leadsHref(f, { ...CLEAR_FILTERS, show: f.tab === "all" ? "" : f.tab, q: f.q })} />;
}
