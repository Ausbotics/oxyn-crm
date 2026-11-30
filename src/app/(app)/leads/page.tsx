import "@/app/styles/leads.css";
import { AddLead } from "@/components/leads/AddLead";
import { ImportLeads } from "@/components/leads/ImportLeads";
import { LeadAdminTools } from "@/components/leads/LeadAdminTools";
import { LeadFilterPanel, activeFilters } from "@/components/leads/LeadFilterPanel";
import { LeadHero } from "@/components/leads/LeadHero";
import { LeadQuests } from "@/components/leads/LeadQuests";
import { LeadSearch } from "@/components/leads/LeadSearch";
import { LeadPayCard, LeadStats } from "@/components/leads/LeadSidebarInfo";
import { LeadStartHere } from "@/components/leads/LeadStartHere";
import { LeadTable } from "@/components/leads/LeadTable";
import { LeadToolsProvider } from "@/components/leads/LeadTools";
import { leadsHref } from "@/components/leads/lead-format";
import { ChipTabs } from "@/components/touch/ChipTabs";
import { LeadsGuide } from "@/components/tour/PageGuides";
import { requireUser } from "@/lib/auth";
import { seenGuide } from "@/lib/tours/seen";
import { LEAD_TABS, leadFiltersQuery, readLeadFilters } from "@/lib/leads";
import { ctxOf, service } from "@/server/services/base";
import { LeadService } from "@/server/services/lead.service";

type SP = Promise<Record<string, string | string[] | undefined>>;

const TAB_TITLE: Record<string, string> = {
  all: "All leads",
  open: "Open leads",
  held: "Leads being written to",
  contacted: "Contacted leads",
  mine: "Your leads",
};

export default async function LeadsPage({ searchParams }: { searchParams: SP }) {
  const me = await requireUser();
  const sp = await searchParams;
  const f = readLeadFilters(sp);
  const { rows, matching, counts, myHeld, choices, people, isAdmin } = await (await service(LeadService)).page(ctxOf(me), f);

  const total = counts.open + counts.held + counts.contacted;
  const tabCount: Record<string, number> = { all: total, open: counts.open, held: counts.held, contacted: counts.contacted, mine: counts.mine };
  const chips = activeFilters(f, people, me.id);
  const narrowed = chips.length > 0 || f.q !== "" || f.tab !== "all";
  const fresh = total === 0;
  const guideSeen = await seenGuide(me.id, "leads");
  const listQuery = leadFiltersQuery({ ...f, page: 1 });
  const filters = <LeadFilterPanel f={f} choices={choices} people={people} meId={me.id} />;
  const adminTools = isAdmin && !fresh && <LeadAdminTools narrowed={narrowed} matching={matching} total={total} listQuery={listQuery} />;
  const addTools = (
    <>
      <ImportLeads className="a-btn-ghost" />
      <AddLead className="a-btn a-c-green" suggestions={choices} />
    </>
  );

  return (
    <LeadToolsProvider suggestions={choices}>
      <div className="a-page lq">
        <div className="a-col-main">
          <div className="guide-row">
            <LeadsGuide seen={guideSeen} admin={isAdmin} fresh={fresh} />
          </div>
          {typeof sp.error === "string" && (
            <p className="lq-error" role="alert">
              {sp.error}
            </p>
          )}

          <LeadHero open={counts.open} doneThisWeek={counts.mineSince} showGoal={!fresh} />

          {fresh ? (
            <LeadStartHere suggestions={choices} />
          ) : (
            <>
              {/* On narrow screens the right column drops below the list, so the tools come up here. */}
              <div className="lq-mtools">
                <div className="lq-top" data-tour="leads-tools-m">{addTools}</div>
                {adminTools && <div data-tour="leads-admin-m">{adminTools}</div>}
              </div>

              <LeadQuests held={myHeld} />

              <section className="a-section" aria-label="Leads">
                <div className="a-section-head lq-list-head">
                  <h2 className="a-title a-title-lg">{TAB_TITLE[f.tab] ?? "Leads"}</h2>
                  <LeadSearch f={f} />
                </div>
                <ChipTabs
                  className="lq-tabs"
                  tour="leads-tabs"
                  label="Show leads"
                  current={f.tab}
                  tabs={LEAD_TABS.map((t) => ({ key: t.key, label: t.label, count: tabCount[t.key], href: leadsHref(f, { show: t.key === "all" ? "" : t.key, page: "" }) }))}
                />

                <details className="a-card lq-mfilters" open={chips.length > 0 || undefined} data-tour="leads-filters-m">
                  <summary>
                    <span>Filters</span>
                    {chips.length > 0 && <span className="lq-mfilters-n">{chips.length} on</span>}
                  </summary>
                  <div className="lq-mfilters-body">{filters}</div>
                </details>

                <LeadTable rows={rows} myHeld={myHeld} f={f} matching={matching} total={total} narrowed={narrowed} meId={me.id} isAdmin={isAdmin} suggestions={choices} />
              </section>
            </>
          )}
        </div>

        <aside className="a-col-side" aria-label="Lead tools">
          {!fresh && <div className="lq-top lq-side-tools" data-tour="leads-tools">{addTools}</div>}
          {adminTools && <div className="lq-side-tools" data-tour="leads-admin">{adminTools}</div>}
          {!fresh && (
            <section className="a-card a-card-pad lq-card lq-side-filters" aria-label="Filters" data-tour="leads-filters">
              <h3 className="a-title a-title-md">Filters</h3>
              {filters}
            </section>
          )}
          <LeadPayCard />
          {!fresh && <LeadStats counts={counts} />}
        </aside>
      </div>
    </LeadToolsProvider>
  );
}
