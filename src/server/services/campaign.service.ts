import "server-only";
import { CAMPAIGN_KINDS, cleanCampaign, cleanEntry, cleanField, cleanMetric, isCampaignKind, KIND_LABEL, MAX_CAMPAIGNS_SHOWN, MAX_FIELDS, MAX_METRICS, MAX_TARGET, summarizeMetric, type CampaignDetail, type CampaignKind, type CampaignProgress, type CampaignRecord, type MyTarget } from "@/lib/campaigns";
import { startOfCalendarDayIn } from "@/lib/org-time";
import type { Repositories } from "@/server/repositories";
import { isManager, type Ctx } from "./base";
import { PlanService } from "@/server/plans/plan.service";
import { upgradeMessage } from "@/server/plans/plans";

const DAY = 86_400_000;
const MAX_ACTIVE = 50;

export class CampaignService {
  constructor(private readonly repos: Repositories) {}

  async create(ctx: Ctx, raw: Parameters<typeof cleanCampaign>[0]): Promise<{ ok: true; campaign: CampaignRecord } | { ok: false; error: string }> {
    if (!isManager(ctx)) return { ok: false, error: "Only an owner or admin can make a campaign." };
    if (!(await new PlanService(this.repos).has(ctx.orgId, "campaigns"))) return { ok: false, error: upgradeMessage("campaigns") };
    const c = cleanCampaign(raw);
    if (!c.ok) return c;
    if ((await this.repos.campaigns.count(ctx.orgId)) >= MAX_ACTIVE) return { ok: false, error: `Up to ${MAX_ACTIVE} campaigns at a time. Archive one first.` };
    const campaign = await this.repos.campaigns.create(ctx.orgId, ctx.userId, c.value);
    await this.repos.audit.record({ orgId: ctx.orgId, actorId: ctx.userId, action: "campaign.create", targetType: "campaign", targetId: campaign.id, meta: { name: campaign.name } });
    return { ok: true, campaign };
  }

  async update(ctx: Ctx, id: string, raw: Parameters<typeof cleanCampaign>[0]): Promise<{ ok: true } | { ok: false; error: string }> {
    const denied = await this.manage(ctx, id);
    if (denied) return { ok: false, error: denied };
    const c = cleanCampaign(raw);
    if (!c.ok) return c;
    if (!(await this.repos.campaigns.update(ctx.orgId, id, c.value))) return { ok: false, error: "That campaign isn't available any more." };
    await this.audit(ctx, "campaign.update", id, { name: c.value.name });
    return { ok: true };
  }

  async archive(ctx: Ctx, id: string): Promise<boolean> {
    if (!isManager(ctx)) return false;
    const done = await this.repos.campaigns.archive(ctx.orgId, id);
    if (done) await this.repos.audit.record({ orgId: ctx.orgId, actorId: ctx.userId, action: "campaign.archive", targetType: "campaign", targetId: id });
    return done;
  }

  async progress(ctx: Pick<Ctx, "orgId">, now: Date = new Date()): Promise<CampaignProgress[]> {
    const [org, list, team] = await Promise.all([this.repos.organizations.findById(ctx.orgId), this.repos.campaigns.list(ctx.orgId, MAX_CAMPAIGNS_SHOWN), this.repos.members.list(ctx.orgId)]);
    return (await this.build(ctx.orgId, list, now, org?.timezone ?? "UTC", team)).map((r) => r.progress);
  }

  async detail(ctx: Ctx, campaignId: string, now: Date = new Date()): Promise<CampaignDetail | null> {
    const [org, c, team] = await Promise.all([this.repos.organizations.findById(ctx.orgId), this.repos.campaigns.find(ctx.orgId, campaignId), this.repos.members.list(ctx.orgId)]);
    if (!c) return null;
    const zone = org?.timezone ?? "UTC";
    const [[r], fields, mine] = await Promise.all([this.build(ctx.orgId, [c], now, zone, team), this.repos.campaigns.fields(c.id), this.repos.campaigns.myTargets(c.id, ctx.userId)]);
    const done = (kind: CampaignKind) => r.counts.byPerson.filter((p) => p.userId === ctx.userId && p.kind === kind).reduce((a, p) => a + p.n, 0);
    const myTargets: MyTarget[] = CAMPAIGN_KINDS.flatMap((kind) => {
      const t = mine.find((m) => m.kind === kind);
      return t ? [{ kind, label: KIND_LABEL[kind], target: t.target, done: done(kind), pct: Math.min(100, Math.round((done(kind) / t.target) * 100)) }] : [];
    });
    return { ...r.progress, metrics: r.progress.metrics ?? [], fields, myTargets, today: this.today(now, zone) };
  }

  private today(now: Date, zone: string): string {
    try {
      return new Intl.DateTimeFormat("en-CA", { timeZone: zone, year: "numeric", month: "2-digit", day: "2-digit" }).format(now);
    } catch {
      return now.toISOString().slice(0, 10);
    }
  }

  private async build(orgId: string, list: CampaignRecord[], now: Date, zone: string, team: { userId: string; name: string }[]) {
    const names = new Map(team.map((m) => [m.userId, m.name]));
    const today = this.today(now, zone);
    const windows = list.map((c) => {
      const from = new Date(startOfCalendarDayIn(c.startsOn, zone));
      const to = new Date(startOfCalendarDayIn(c.endsOn, zone) + DAY);
      return { c, from, to };
    });
    const [all, metrics] = await Promise.all([
      this.repos.campaigns.countsMany(
        orgId,
        windows.map(({ c, from, to }) => ({ id: c.id, from, to: new Date(Math.min(to.getTime(), now.getTime() + DAY)), tag: c.tag })),
      ),
      this.repos.campaigns.metricsMany(list.map((c) => c.id)),
    ]);
    return windows.map(({ c, from, to }) => {
      const counts = all.get(c.id) ?? { byKind: {}, byPerson: [] };
      const people = new Map<string, { userId: string; name: string; total: number; counts: Partial<Record<CampaignKind, number>> }>();
      for (const p of counts.byPerson) {
        const cur = people.get(p.userId) ?? { userId: p.userId, name: names.get(p.userId) ?? "A former teammate", total: 0, counts: {} };
        cur.counts[p.kind] = (cur.counts[p.kind] ?? 0) + p.n;
        cur.total += p.n;
        people.set(p.userId, cur);
      }
      const progress: CampaignProgress = {
        campaign: c,
        state: now < from ? ("upcoming" as const) : now >= to ? ("ended" as const) : ("running" as const),
        daysLeft: Math.max(0, Math.ceil((to.getTime() - now.getTime()) / DAY)),
        targets: c.targets.map((t) => {
          const done = counts.byKind[t.kind] ?? 0;
          return { kind: t.kind, label: KIND_LABEL[t.kind], target: t.target, done, pct: Math.min(100, Math.round((done / t.target) * 100)) };
        }),
        people: [...people.values()].sort((a, b) => b.total - a.total),
        metrics: (metrics.get(c.id) ?? []).map((m) => summarizeMetric(m, today)),
      };
      return { progress, counts };
    });
  }

  private async manage(ctx: Ctx, campaignId: string): Promise<string | null> {
    if (!isManager(ctx)) return "Only an owner or admin can change this.";
    if (!(await new PlanService(this.repos).has(ctx.orgId, "campaigns"))) return upgradeMessage("campaigns");
    return (await this.repos.campaigns.find(ctx.orgId, campaignId)) ? null : "That campaign isn't available any more.";
  }

  private audit(ctx: Ctx, action: string, campaignId: string, meta?: Record<string, unknown>) {
    return this.repos.audit.record({ orgId: ctx.orgId, actorId: ctx.userId, action, targetType: "campaign", targetId: campaignId, meta });
  }

  async addMetric(ctx: Ctx, campaignId: string, raw: Parameters<typeof cleanMetric>[0]): Promise<{ ok: true } | { ok: false; error: string }> {
    const denied = await this.manage(ctx, campaignId);
    if (denied) return { ok: false, error: denied };
    const m = cleanMetric(raw);
    if (!m.ok) return m;
    if ((await this.repos.campaigns.countMetrics(campaignId)) >= MAX_METRICS) return { ok: false, error: `Up to ${MAX_METRICS} trackers per campaign.` };
    await this.repos.campaigns.addMetric(campaignId, m.value);
    await this.audit(ctx, "campaign.metric_add", campaignId, { name: m.value.name });
    return { ok: true };
  }

  async updateMetric(ctx: Ctx, campaignId: string, metricId: string, raw: Parameters<typeof cleanMetric>[0]): Promise<{ ok: true } | { ok: false; error: string }> {
    const denied = await this.manage(ctx, campaignId);
    if (denied) return { ok: false, error: denied };
    const m = cleanMetric(raw);
    if (!m.ok) return m;
    if (!(await this.repos.campaigns.updateMetric(campaignId, metricId, m.value))) return { ok: false, error: "That tracker isn't there any more." };
    await this.audit(ctx, "campaign.metric_update", campaignId, { name: m.value.name });
    return { ok: true };
  }

  async removeMetric(ctx: Ctx, campaignId: string, metricId: string): Promise<boolean> {
    if (await this.manage(ctx, campaignId)) return false;
    const done = await this.repos.campaigns.removeMetric(campaignId, metricId);
    if (done) await this.audit(ctx, "campaign.metric_remove", campaignId, { metricId });
    return done;
  }

  async logMetric(ctx: Ctx, campaignId: string, metricId: string, raw: { day?: unknown; value?: unknown }): Promise<{ ok: true } | { ok: false; error: string }> {
    const [org, c] = await Promise.all([this.repos.organizations.findById(ctx.orgId), this.repos.campaigns.find(ctx.orgId, campaignId)]);
    if (!c || !(await this.repos.campaigns.hasMetric(campaignId, metricId))) return { ok: false, error: "That tracker isn't available any more." };
    const e = cleanEntry(raw, this.today(new Date(), org?.timezone ?? "UTC"));
    if (!e.ok) return e;
    await this.repos.campaigns.upsertEntry(metricId, e.value.day, e.value.value, ctx.userId);
    await this.audit(ctx, "campaign.metric_log", campaignId, { metricId, day: e.value.day, value: e.value.value });
    return { ok: true };
  }

  async deleteEntry(ctx: Ctx, campaignId: string, metricId: string, day: string): Promise<boolean> {
    if (await this.manage(ctx, campaignId)) return false;
    const done = await this.repos.campaigns.deleteEntry(campaignId, metricId, day);
    if (done) await this.audit(ctx, "campaign.metric_entry_delete", campaignId, { metricId, day });
    return done;
  }

  async setMyTargets(ctx: Ctx, campaignId: string, raw: Record<string, unknown>): Promise<{ ok: true } | { ok: false; error: string }> {
    if (!(await this.repos.campaigns.find(ctx.orgId, campaignId))) return { ok: false, error: "That campaign isn't available any more." };
    const set: { kind: string; target: number }[] = [];
    const clear: string[] = [];
    for (const [kind, v] of Object.entries(raw)) {
      if (!isCampaignKind(kind) || v === undefined || v === null) continue;
      const n = v === "" ? 0 : Math.round(Number(v));
      if (!Number.isFinite(n) || n < 0 || n > MAX_TARGET) return { ok: false, error: `The ${KIND_LABEL[kind].toLowerCase()} target should be a number up to ${MAX_TARGET.toLocaleString("en")}.` };
      (n > 0 ? set.push({ kind, target: n }) : clear.push(kind));
    }
    await this.repos.campaigns.setMyTargets(campaignId, ctx.userId, set, clear);
    await this.audit(ctx, "campaign.my_targets", campaignId, { set: set.length, cleared: clear.length });
    return { ok: true };
  }

  async addField(ctx: Ctx, campaignId: string, raw: Parameters<typeof cleanField>[0]): Promise<{ ok: true } | { ok: false; error: string }> {
    const denied = await this.manage(ctx, campaignId);
    if (denied) return { ok: false, error: denied };
    const f = cleanField(raw);
    if (!f.ok) return f;
    if ((await this.repos.campaigns.countFields(campaignId)) >= MAX_FIELDS) return { ok: false, error: `Up to ${MAX_FIELDS} custom fields per campaign.` };
    await this.repos.campaigns.addField(campaignId, f.value);
    await this.audit(ctx, "campaign.field_add", campaignId, { label: f.value.label });
    return { ok: true };
  }

  async updateField(ctx: Ctx, campaignId: string, fieldId: string, raw: Parameters<typeof cleanField>[0]): Promise<{ ok: true } | { ok: false; error: string }> {
    const denied = await this.manage(ctx, campaignId);
    if (denied) return { ok: false, error: denied };
    const f = cleanField(raw);
    if (!f.ok) return f;
    if (!(await this.repos.campaigns.updateField(campaignId, fieldId, f.value))) return { ok: false, error: "That field isn't available any more." };
    await this.audit(ctx, "campaign.field_update", campaignId, { label: f.value.label });
    return { ok: true };
  }

  async removeField(ctx: Ctx, campaignId: string, fieldId: string): Promise<boolean> {
    if (await this.manage(ctx, campaignId)) return false;
    const done = await this.repos.campaigns.removeField(campaignId, fieldId);
    if (done) await this.audit(ctx, "campaign.field_remove", campaignId, { fieldId });
    return done;
  }
}
