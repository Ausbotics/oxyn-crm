import "@/app/styles/campaigns.css";
import { notFound } from "next/navigation";
import { removeMetricAction } from "@/app/campaign-actions";
import { AddMetricForm } from "@/components/campaigns/AddMetricForm";
import { CampaignForm } from "@/components/campaigns/CampaignForm";
import { FieldsEditor } from "@/components/campaigns/FieldsEditor";
import {
  MetricHistory,
  num,
  signed,
  tone,
} from "@/components/campaigns/MetricHistory";
import { MetricLogForm } from "@/components/campaigns/MetricLogForm";
import { MyTargetsForm } from "@/components/campaigns/MyTargetsForm";
import { Sparkline } from "@/components/campaigns/Sparkline";
import { ConfirmButton } from "@/components/ConfirmButton";
import { CardHead, Empty, PageHead, UpgradeNote } from "@/components/ui";
import { requireUser } from "@/lib/auth";
import { MAX_METRICS } from "@/lib/campaigns";
import { PlanService } from "@/server/plans/plan.service";
import { planNeeded } from "@/server/plans/plans";
import { ctxOf, isManager, service } from "@/server/services/base";
import { CampaignService } from "@/server/services/campaign.service";

const STATE_WORDS = {
  upcoming: "Starts soon",
  running: "Running",
  ended: "Ended",
} as const;

function Bars({
  items,
}: {
  items: {
    key: string;
    label: string;
    done: number;
    target: number;
    pct: number;
  }[];
}) {
  return (
    <ul className="cp-bars">
      {items.map((t) => (
        <li key={t.key}>
          <div className="cp-bar-head">
            <strong>{t.label}</strong>
            <span>
              {num(t.done)} of {num(t.target)} · {t.pct}%
            </span>
          </div>
          <div
            className="cp-bar"
            role="progressbar"
            aria-valuenow={t.pct}
            aria-valuemin={0}
            aria-valuemax={100}
            aria-label={`${t.label} progress`}
          >
            <span style={{ width: `${t.pct}%` }} />
          </div>
        </li>
      ))}
    </ul>
  );
}

export default async function CampaignPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const user = await requireUser();
  const { id } = await params;
  const ctx = ctxOf(user);
  const manager = isManager(user);
  const [d, unlocked] = await Promise.all([
    (await service(CampaignService)).detail(ctx, id),
    (await service(PlanService)).has(ctx.orgId, "campaigns"),
  ]);
  if (!d) notFound();
  const canEdit = manager && unlocked;
  return (
    <main className="main">
      <PageHead
        title={d.campaign.name}
        back={{ href: "/campaigns", label: "All campaigns" }}
        sub={`${d.campaign.startsOn} to ${d.campaign.endsOn} · ${STATE_WORDS[d.state]}${d.state === "running" ? ` · ${d.daysLeft} ${d.daysLeft === 1 ? "day" : "days"} left` : ""}${d.campaign.tag ? ` · only leads tagged "${d.campaign.tag}"` : ""}`}
      />
      {!unlocked && (
        <UpgradeNote manager={manager}>{planNeeded("campaigns")}</UpgradeNote>
      )}

      {canEdit && (
        <section className="card" aria-label="Edit campaign">
          <div className="tpl-pad">
            <details className="cp-history">
              <summary>
                Edit campaign: name, dates, tag and team targets
              </summary>
              <CampaignForm campaign={d.campaign} />
            </details>
          </div>
        </section>
      )}

      {(d.fields.length > 0 || canEdit) && (
        <section className="card" aria-label="Campaign details">
          <CardHead
            title="Details"
            aside={canEdit ? "Owners and admins can edit" : undefined}
          />
          <div className="tpl-pad">
            {canEdit ? (
              <FieldsEditor campaignId={id} fields={d.fields} />
            ) : (
              <dl className="cp-fields">
                {d.fields.map((f) => (
                  <div key={f.id}>
                    <dt>{f.label}</dt>
                    <dd>{f.value || "–"}</dd>
                  </div>
                ))}
              </dl>
            )}
          </div>
        </section>
      )}

      {d.metrics.map((s) => (
        <section className="card" key={s.metric.id} aria-label={s.metric.name}>
          <CardHead title={s.metric.name} aside={s.metric.unit ?? undefined} />
          <div className="tpl-pad">
            <div className="cp-metric-top">
              <div>
                <p className="cp-big" aria-label={`Latest ${s.metric.name}`}>
                  {s.latest == null ? "–" : num(s.latest)}
                </p>
                <p className="small muted">
                  {s.latestDay ? `as of ${s.latestDay}` : "Nothing logged yet"}
                </p>
              </div>
              <p className={`cp-change ${tone(s.changeToday)}`}>
                {s.changeToday == null
                  ? ""
                  : `${signed(s.changeToday)} ${s.today != null ? "today" : "since last entry"}`}
              </p>
              <Sparkline
                values={[...s.history].reverse().map((h) => h.value)}
                label={`${s.metric.name} over time`}
              />
            </div>
            <dl className="cp-stats">
              <div>
                <dt>Growth since start</dt>
                <dd className={tone(s.growth)}>
                  {s.growth == null
                    ? "–"
                    : `${signed(s.growth)}${s.growthPct == null ? "" : ` (${s.growthPct > 0 ? "+" : ""}${s.growthPct}%)`}`}
                </dd>
              </div>
              <div>
                <dt>Average per day</dt>
                <dd>{s.perDay == null ? "–" : signed(s.perDay)}</dd>
              </div>
              <div>
                <dt>Target</dt>
                <dd>{s.metric.target == null ? "–" : num(s.metric.target)}</dd>
              </div>
            </dl>
            {s.metric.target != null && s.targetPct != null && (
              <div>
                <div className="cp-bar-head">
                  <strong>Progress to target</strong>
                  <span>{s.targetPct}%</span>
                </div>
                <div
                  className="cp-bar"
                  role="progressbar"
                  aria-valuenow={s.targetPct}
                  aria-valuemin={0}
                  aria-valuemax={100}
                  aria-label={`${s.metric.name} progress to target`}
                >
                  <span style={{ width: `${s.targetPct}%` }} />
                </div>
              </div>
            )}
            <MetricLogForm
              campaignId={id}
              metricId={s.metric.id}
              today={d.today}
              name={s.metric.name}
            />
            <MetricHistory campaignId={id} s={s} manager={canEdit} />
            {canEdit && (
              <details className="cp-history">
                <summary>Edit tracker</summary>
                <AddMetricForm campaignId={id} metric={s.metric} />
              </details>
            )}
            {canEdit && (
              <form action={removeMetricAction.bind(null, id, s.metric.id)}>
                <ConfirmButton
                  label="Remove tracker"
                  confirmLabel="Remove it and its history?"
                  className="a-btn a-btn-sm a-btn-ghost"
                />
              </form>
            )}
          </div>
        </section>
      ))}

      {canEdit && d.metrics.length < MAX_METRICS && (
        <section className="card" aria-label="Add a tracker">
          <CardHead
            title="Add a tracker"
            aside="Something you count day by day"
          />
          <div className="tpl-pad">
            <AddMetricForm campaignId={id} />
          </div>
        </section>
      )}
      {d.metrics.length === 0 && !canEdit && (
        <section className="card">
          <Empty title="No trackers yet">
            An owner or admin can add one, for example LinkedIn followers.
          </Empty>
        </section>
      )}

      <section className="card" aria-label="Team targets">
        <CardHead title="Team targets" />
        <div className="tpl-pad">
          {d.targets.length === 0 ? (
            <p className="small muted">No team targets set.</p>
          ) : (
            <Bars items={d.targets.map((t) => ({ key: t.kind, ...t }))} />
          )}
        </div>
      </section>

      <section className="card" aria-label="My targets">
        <CardHead title="My targets" aside="Only for you" />
        <div className="tpl-pad">
          {d.myTargets.length > 0 && (
            <Bars items={d.myTargets.map((t) => ({ key: t.kind, ...t }))} />
          )}
          <MyTargetsForm campaignId={id} mine={d.myTargets} />
        </div>
      </section>
    </main>
  );
}
