import "@/app/styles/leads.css";
import { AddLead } from "@/components/leads/AddLead";
import { LeadAdminTools } from "@/components/leads/LeadAdminTools";
import { LeadFilterPanel, activeFilters } from "@/components/leads/LeadFilterPanel";
import { LeadHero } from "@/components/leads/LeadHero";
import { LeadQuests } from "@/components/leads/LeadQuests";
import { LeadSearch } from "@/components/leads/LeadSearch";
import { LeadPayNote, LeadStats } from "@/components/leads/LeadSidebarInfo";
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
  const chips = activeFilters(f, people, me.id);
  const narrowed = chips.length > 0 || f.q !== "" || f.tab !== "all";
  const fresh = total === 0;
  const guideSeen = await seenGuide(me.id, "leads");
  const listQuery = leadFiltersQuery({ ...f, page: 1 });
  const filters = <LeadFilterPanel f={f} choices={choices} people={people} meId={me.id} />;
  const adminTools = isAdmin && !fresh ? <LeadAdminTools narrowed={narrowed} matching={matching} total={total} listQuery={listQuery} /> : null;

  return (
    <LeadToolsProvider suggestions={choices}>
      <div className="a-page lq">
        <div className="a-col-main">
          {/* How a quest pays on the left; on the right one button out in the open (Add lead), with
              Import, export, delete and the guides in "⋯". */}
          <div className="lq-head">
            <LeadPayNote />
            <div className="lq-head-acts" data-tour="leads-tools">
              <LeadsGuide seen={guideSeen} admin={isAdmin} fresh={fresh} actions={adminTools} />
              {!fresh && <AddLead className="a-btn a-c-green" suggestions={choices} />}
            </div>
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
              <LeadQuests held={myHeld} />

              <section className="a-section lq-section" aria-label="Leads">
                <h2 className="sr-only">{TAB_TITLE[f.tab] ?? "Leads"}</h2>
                {/* The totals, once, right over the tabs and filters. */}
                <LeadStats counts={counts} />
                {/* Which leads on the left, search on the right; the filter pills under them. */}
                <div className="lq-toolbar">
                  <ChipTabs
                    className="lq-tabs"
                    tour="leads-tabs"
                    label="Show leads"
                    current={f.tab}
                    tabs={LEAD_TABS.map((t) => ({ key: t.key, label: t.label, href: leadsHref(f, { show: t.key === "all" ? "" : t.key, page: "" }) }))}
                  />
                  <LeadSearch f={f} />
                </div>
                <div data-tour="leads-filters">{filters}</div>

                <LeadTable rows={rows} myHeld={myHeld} f={f} matching={matching} total={total} narrowed={narrowed} meId={me.id} isAdmin={isAdmin} suggestions={choices} />
              </section>
            </>
          )}
        </div>
      </div>
    </LeadToolsProvider>
  );
}
