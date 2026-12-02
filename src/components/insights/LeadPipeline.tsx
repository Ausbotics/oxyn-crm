import type { CSSProperties } from "react";
import { ChartCard, ChartEmpty, ChartFoot } from "@/components/charts";
import { FEW, rateText, type LeadPipeline as LeadPipelineData } from "@/lib/insights-analysis";

type Stage = { name: string; value: number; detail: string };

/**
 * Of the leads taken from the list in the last 30 days: how many got emailed, and how many of those were followed up.
 * Three bars, each as long as its share of the leads taken, with every number also written out in words.
 * Under them, where the rest went (hold ran out, still holding, follow-up not due yet).
 * `who` is "you", a first name or "the team".
 */
export function LeadPipeline({ data, who, openLeads, empty }: { data: LeadPipelineData; who: string; openLeads: number | null; empty: string }) {
  const { taken, contacted, followedUp, dueForFollowUp, lapsed, holding, notDueYet, closedNoFollowUp } = data;
  const note = `Leads ${who} took from the list in the last 30 days, and how far each one got`;

  if (taken === 0) {
    return (
      <ChartCard title="Lead pipeline" note={note}>
        <ChartEmpty>{empty}</ChartEmpty>
      </ChartCard>
    );
  }

  const contactedRate = rateText(contacted, taken);
  const followedRate = rateText(followedUp, dueForFollowUp);
  // No "0 · 0%": a share only when some did lapse.
  const lapsedRate = lapsed > 0 && taken >= FEW ? rateText(lapsed, taken) : null;

  const stages: Stage[] = [
    { name: "Taken", value: taken, detail: `${taken} ${taken === 1 ? "lead" : "leads"} taken` },
    { name: "Emailed", value: contacted, detail: `${contacted} of ${taken} taken${contactedRate ? ` · ${contactedRate}` : ""}` },
    {
      name: "Followed up",
      value: followedUp,
      detail: dueForFollowUp === 0 ? "None due a follow-up yet" : `${followedUp} of ${dueForFollowUp} due a follow-up${followedRate ? ` · ${followedRate}` : ""}`,
    },
  ];

  return (
    <ChartCard title="Lead pipeline" note={note}>
      <ol className="ins-funnel" aria-label="Lead pipeline, stage by stage">
        {stages.map((s) => (
          <li className="ins-stage" key={s.name}>
            <div className="ins-stage-head">
              <span className="ins-stage-name">{s.name}</span>
              <b className="ins-stage-n">{s.value}</b>
            </div>
            <div className="ins-stage-track" aria-hidden="true">
              {s.value > 0 && <span className="ins-stage-fill" style={{ "--w": `${Math.min(100, Math.max(2, (s.value / taken) * 100))}%` } as CSSProperties} />}
            </div>
            <p className="ins-stage-detail">{s.detail}</p>
          </li>
        ))}
      </ol>

      <dl className="ins-leaks">
        <div>
          <dt>Hold ran out, no email</dt>
          <dd>
            {lapsed}
            {lapsedRate ? ` · ${lapsedRate}` : ""}
          </dd>
        </div>
        {holding > 0 && (
          <div>
            <dt>Still holding, not emailed yet</dt>
            <dd>{holding}</dd>
          </div>
        )}
        {notDueYet > 0 && (
          <div>
            <dt>Emailed, follow-up not due yet</dt>
            <dd>{notDueYet}</dd>
          </div>
        )}
        {closedNoFollowUp > 0 && (
          <div>
            <dt>Emailed, closed as no follow-up needed</dt>
            <dd>{closedNoFollowUp}</dd>
          </div>
        )}
      </dl>

      <ChartFoot>
        Each lead counts once, for whoever took it last.
        {openLeads !== null && openLeads > 0 && (
          <>
            {" "}
            <b>{openLeads}</b> {openLeads === 1 ? "lead is" : "leads are"} in the list with nobody on {openLeads === 1 ? "it" : "them"} right now.
          </>
        )}
      </ChartFoot>
    </ChartCard>
  );
}
