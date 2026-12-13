import "@/app/styles/leads.css";
import { AddLead } from "@/components/leads/AddLead";
import { LeadAdminTools } from "@/components/leads/LeadAdminTools";
import { PlanService } from "@/server/plans/plan.service";
import { LeadFilterPanel, activeFilters } from "@/components/leads/LeadFilterPanel";
import { LeadHero } from "@/components/leads/LeadHero";
import { LeadQuests } from "@/components/leads/LeadQuests";
import { LeadSearch } from "@/components/leads/LeadSearch";
import { LeadPayNote, LeadStats } from "@/components/leads/LeadSidebarInfo";
import { LeadStartHere } from "@/components/leads/LeadStartHere";
import { LeadTable } from "@/components/leads/LeadTable";
import { LeadToolsProvider } from "@/components/leads/LeadTools";
import { leadsHref } from "@/components/leads/lead-format";
import { PeoplePicker } from "@/components/ui";
import { LeadsGuide } from "@/components/tour/PageGuides";
import { requireUser } from "@/lib/auth";
import { seenGuide } from "@/lib/tours/seen";
import { isLeadNotice, leadFiltersQuery, readLeadFilters } from "@/lib/leads";
import { ctxOf, service } from "@/server/services/base";
import { LeadService } from "@/server/services/lead.service";
import { OutreachService } from "@/server/services/outreach.service";
import { logError } from "@/lib/log";

type SP = Promise<Record<string, string | string[] | undefined>>;

const TAB_TITLE: Record<string, string> = {
  all: "All leads",
  open: "Open leads",
  held: "Leads being written to",
  contacted: "Contacted leads",
  mine: "My leads",
};

export default async function LeadsPage({ searchParams }: { searchParams: SP }) {
  const me = await requireUser();
  const sp = await searchParams;
  const f = readLeadFilters(sp);
  const [{ rows: pageRows, matching, counts, myHeld, choices, people, isAdmin }, csv] = await Promise.all([(await service(LeadService)).page(ctxOf(me), f), (await service(PlanService)).has(me.orgId, "leadCsv")]);
  // Outreach status per row; the list still shows without it if it can't be worked out.
  const outreach = await (await service(OutreachService)).statuses(ctxOf(me), pageRows.map((r) => r.id)).catch((err) => {
    logError("[leads] could not load outreach statuses", err);
    return new Map();
  });
  const rows = pageRows.map((r) => ({ ...r, outreach: outreach.get(r.id) ?? null }));

  const total = counts.open + counts.held + counts.contacted;
  const chips = activeFilters(f, people, me.id);
  const narrowed = chips.length > 0 || f.q !== "" || f.tab !== "all";
  const fresh = total === 0;
  const guideSeen = await seenGuide(me.id, "leads");
  const listQuery = leadFiltersQuery({ ...f, page: 1 });
  const filters = <LeadFilterPanel f={f} choices={choices} people={people} meId={me.id} />;
  const adminTools = isAdmin && !fresh ? <LeadAdminTools narrowed={narrowed} matching={matching} total={total} listQuery={listQuery} csv={csv} /> : null;

  return (
    <LeadToolsProvider suggestions={choices}>
      <div className="a-page lq">
        <div className="a-col-main">
          <div className="lq-head">
            <LeadPayNote />
            <div className="lq-head-acts" data-tour="leads-tools">
              <LeadsGuide seen={guideSeen} admin={isAdmin} fresh={fresh} actions={adminTools} />
              {!fresh && <AddLead className="a-btn" suggestions={choices} />}
            </div>
          </div>
          {isLeadNotice(sp.error) && (
            <p className="lq-error" role="alert">
              {sp.error}
            </p>
          )}

          <div className={`lq-top${!fresh ? " lq-top-3" : ""}`}>
            {!fresh && <LeadStats counts={counts} />}
            {!fresh && <LeadQuests held={myHeld} />}
            <LeadHero open={counts.open} doneThisWeek={counts.mineSince} showGoal={!fresh} />
          </div>

          {fresh ? (
            <LeadStartHere suggestions={choices} />
          ) : (
            <>

              <section className="a-section lq-section" aria-label="Leads">
                <h2 className="sr-only">{TAB_TITLE[f.tab] ?? "Leads"}</h2>
                <div className="lq-toolbar">
                  <div className="lq-people" data-tour="leads-people">
                    <PeoplePicker
                      people={[...people].sort((a, b) => (a.id === me.id ? -1 : b.id === me.id ? 1 : a.name.localeCompare(b.name)))}
                      meId={me.id}
                      viewing={f.by ?? ""}
                      label="Show leads held or contacted by"
                      everyone={{ href: leadsHref(f, { show: "", by: "", page: "" }), current: !f.by, label: "All" }}
                      hrefFor={(id) => leadsHref(f, { show: "", by: id, page: "" })}
                    />
                  </div>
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
