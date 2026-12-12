import "@/app/styles/campaigns.css";
import Link from "next/link";
import { archiveCampaign } from "@/app/campaign-actions";
import { num, signed } from "@/components/campaigns/MetricHistory";
import { NewCampaign } from "@/components/campaigns/NewCampaign";
import { SubmitButton } from "@/components/SubmitButton";
import { CardHead, Empty, PageHead, UpgradeNote } from "@/components/ui";
import { PlanService } from "@/server/plans/plan.service";
import { planNeeded } from "@/server/plans/plans";
import { requireUser } from "@/lib/auth";
import { KIND_LABEL } from "@/lib/campaigns";
import { ctxOf, isManager, service } from "@/server/services/base";
import { CampaignService } from "@/server/services/campaign.service";

const STATE_WORDS = { upcoming: "Starts soon", running: "Running", ended: "Ended" } as const;

const day = (iso: string) => new Date(`${iso}T00:00:00Z`).toLocaleDateString("en-GB", { day: "numeric", month: "short", timeZone: "UTC" });

export default async function CampaignsPage() {
  const user = await requireUser();
  const ctx = ctxOf(user);
  const manager = isManager(user);
  const [list, unlocked] = await Promise.all([(await service(CampaignService)).progress(ctx), (await service(PlanService)).has(ctx.orgId, "campaigns")]);
  return (
    <main className="main">
      <PageHead title="Campaigns" sub="Set targets for emails, LinkedIn messages, calls and meetings over a date range. Progress counts what the team logs.">
        {manager && unlocked && <NewCampaign />}
      </PageHead>
      {!unlocked && (
        <UpgradeNote manager={manager}>
          {planNeeded("campaigns")} {list.length > 0 ? "Campaigns you already have still show below." : "Set team targets over a date range and track progress as people log work."}
        </UpgradeNote>
      )}
      {list.length === 0 ? (
        unlocked && (
        <section className="card">
          <Empty title="No campaigns yet">{manager ? "Use New campaign, for example 50 emails and 30 LinkedIn messages by month end." : "An owner or admin can start one."}</Empty>
        </section>
        )
      ) : (
        list.map((p) => (
          <section className="card" key={p.campaign.id} aria-label={p.campaign.name}>
            <CardHead title={p.campaign.name} aside={<span className={`pill cp-state cp-${p.state}`}>{STATE_WORDS[p.state]}{p.state === "running" ? ` · ${p.daysLeft} ${p.daysLeft === 1 ? "day" : "days"} left` : ""}</span>} />
            <div className="tpl-pad">
              <p className="small muted">
                {day(p.campaign.startsOn)} to {day(p.campaign.endsOn)}
                {p.campaign.tag ? ` · leads tagged "${p.campaign.tag}"` : ""}
              </p>
              {p.metrics && p.metrics.length > 0 && (
                <ul className="cp-teasers" aria-label="Trackers">
                  {p.metrics.map((m) => (
                    <li key={m.metric.id}>
                      {m.metric.name} {m.latest == null ? "not logged yet" : num(m.latest)}
                      {m.changeToday != null && m.changeToday !== 0 ? ` · ${signed(m.changeToday)} today` : ""}
                    </li>
                  ))}
                </ul>
              )}
              <ul className="cp-bars">
                {p.targets.map((t) => (
                  <li key={t.kind}>
                    <div className="cp-bar-head">
                      <strong>{t.label}</strong>
                      <span>
                        {t.done}/{t.target} · {t.pct}%
                      </span>
                    </div>
                    <div className="cp-bar" role="progressbar" aria-valuenow={t.pct} aria-valuemin={0} aria-valuemax={100} aria-label={`${t.label} progress`}>
                      <span style={{ width: `${t.pct}%` }} />
                    </div>
                  </li>
                ))}
              </ul>
              {p.people.length > 0 && (
                <details className="cp-who">
                  <summary>Who did what ({p.people.length})</summary>
                <table className="cp-people">
                  <tbody>
                    {p.people.map((x) => (
                      <tr key={x.userId}>
                        <th scope="row">{x.name}</th>
                        <td>
                          {Object.entries(x.counts)
                            .map(([k, n]) => `${n} ${KIND_LABEL[k as keyof typeof KIND_LABEL].toLowerCase()}`)
                            .join(" · ")}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
                </details>
              )}
              <div className="cp-foot">
                <Link href={`/campaigns/${p.campaign.id}`} className="a-btn a-btn-sm a-btn-ghost" aria-label={`${manager && unlocked ? "Open or edit" : "Open"} ${p.campaign.name}`}>
                  {manager && unlocked ? "Open or edit" : "Open"}
                </Link>
                {manager && (
                  <form action={archiveCampaign.bind(null, p.campaign.id)}>
                    <SubmitButton className="a-btn a-btn-sm a-btn-ghost" pendingText="…">
                      Archive
                    </SubmitButton>
                  </form>
                )}
              </div>
            </div>
          </section>
        ))
      )}
    </main>
  );
}
