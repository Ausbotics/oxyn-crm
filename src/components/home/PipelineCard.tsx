import Link from "next/link";
import { money, type Pipeline } from "@/lib/deals";
import { LEAD_STAGES, STAGE_LABEL } from "@/lib/leads";

/** Where the team's contacted leads stand, with what each stage is worth, and what was won this month. */
export function PipelineCard({ data }: { data: Pipeline }) {
  const open = LEAD_STAGES.filter((s) => s !== "won" && s !== "lost");
  const openCount = open.reduce((n, s) => n + data.stages[s].count, 0);
  const openValue = open.reduce((n, s) => n + data.stages[s].value, 0);
  return (
    <section className="a-card a-card-pad h-trend-card" aria-labelledby="pipe-title">
      <div className="a-card-head">
        <h3 id="pipe-title" className="a-title a-title-md">
          Pipeline
        </h3>
        <Link href="/leads?show=contacted" className="a-cap a-muted-text">
          See leads
        </Link>
      </div>
      <p className="h-ft-lead">
        <b>{money(data.won.value)}</b> won this month from {data.won.count} {data.won.count === 1 ? "lead" : "leads"}.
      </p>
      {openCount === 0 ? (
        <p className="h-trend-empty">No leads are in play yet. Move a contacted lead to Replied, Interested or Meeting from its ⋯ menu on the Leads page.</p>
      ) : (
        <ul className="pipe-list">
          {open.map((s) => (
            <li key={s}>
              <Link href={`/leads?stage=${s}`}>
                <span>{STAGE_LABEL[s]}</span>
                <span>
                  {data.stages[s].count} {data.stages[s].count === 1 ? "lead" : "leads"}
                  {data.stages[s].value > 0 ? ` · ${money(data.stages[s].value)}` : ""}
                </span>
              </Link>
            </li>
          ))}
          <li className="pipe-total">
            <span>In play</span>
            <span>
              {openCount} · {money(openValue)}
            </span>
          </li>
        </ul>
      )}
    </section>
  );
}
