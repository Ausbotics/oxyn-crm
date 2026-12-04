import "server-only";
import { cleanCampaign, KIND_LABEL, MAX_CAMPAIGNS_SHOWN, type CampaignKind, type CampaignProgress, type CampaignRecord } from "@/lib/campaigns";
import { startOfCalendarDayIn } from "@/lib/org-time";
import type { Repositories } from "@/server/repositories";
import { isManager, type Ctx } from "./base";

const DAY = 86_400_000;
const MAX_ACTIVE = 50;

/**
 * Campaigns with targets for kinds of activity. Everyone in the organization sees how a campaign is going; owners and
 * admins make and archive them. Progress is counted from the emails sent and touchpoints logged on the campaign's days
 * (in the organization's own time zone), optionally only on leads with the campaign's tag.
 */
export class CampaignService {
  constructor(private readonly repos: Repositories) {}

  async create(ctx: Ctx, raw: Parameters<typeof cleanCampaign>[0]): Promise<{ ok: true; campaign: CampaignRecord } | { ok: false; error: string }> {
    if (!isManager(ctx)) return { ok: false, error: "Only an owner or admin can make a campaign." };
    const c = cleanCampaign(raw);
    if (!c.ok) return c;
    if ((await this.repos.campaigns.count(ctx.orgId)) >= MAX_ACTIVE) return { ok: false, error: `Up to ${MAX_ACTIVE} campaigns at a time. Archive one first.` };
    const campaign = await this.repos.campaigns.create(ctx.orgId, ctx.userId, c.value);
    await this.repos.audit.record({ orgId: ctx.orgId, actorId: ctx.userId, action: "campaign.create", targetType: "campaign", targetId: campaign.id, meta: { name: campaign.name } });
    return { ok: true, campaign };
  }

  async archive(ctx: Ctx, id: string): Promise<boolean> {
    if (!isManager(ctx)) return false;
    const done = await this.repos.campaigns.archive(ctx.orgId, id);
    if (done) await this.repos.audit.record({ orgId: ctx.orgId, actorId: ctx.userId, action: "campaign.archive", targetType: "campaign", targetId: id });
    return done;
  }

  /** The organization's campaigns, each with its progress against the targets and each person's share. */
  async progress(ctx: Pick<Ctx, "orgId">, now: Date = new Date()): Promise<CampaignProgress[]> {
    const [org, list, team] = await Promise.all([this.repos.organizations.findById(ctx.orgId), this.repos.campaigns.list(ctx.orgId, MAX_CAMPAIGNS_SHOWN), this.repos.members.list(ctx.orgId)]);
    const zone = org?.timezone ?? "UTC";
    const names = new Map(team.map((m) => [m.userId, m.name]));
    return Promise.all(
      list.map(async (c) => {
        const from = new Date(startOfCalendarDayIn(c.startsOn, zone));
        const to = new Date(startOfCalendarDayIn(c.endsOn, zone) + DAY);
        const counts = await this.repos.campaigns.counts(ctx.orgId, { from, to: new Date(Math.min(to.getTime(), now.getTime() + DAY)), tag: c.tag });
        const people = new Map<string, { userId: string; name: string; total: number; counts: Partial<Record<CampaignKind, number>> }>();
        for (const p of counts.byPerson) {
          const cur = people.get(p.userId) ?? { userId: p.userId, name: names.get(p.userId) ?? "A former teammate", total: 0, counts: {} };
          cur.counts[p.kind] = (cur.counts[p.kind] ?? 0) + p.n;
          cur.total += p.n;
          people.set(p.userId, cur);
        }
        return {
          campaign: c,
          state: now < from ? ("upcoming" as const) : now >= to ? ("ended" as const) : ("running" as const),
          daysLeft: Math.max(0, Math.ceil((to.getTime() - now.getTime()) / DAY)),
          targets: c.targets.map((t) => {
            const done = counts.byKind[t.kind] ?? 0;
            return { kind: t.kind, label: KIND_LABEL[t.kind], target: t.target, done, pct: Math.min(100, Math.round((done / t.target) * 100)) };
          }),
          people: [...people.values()].sort((a, b) => b.total - a.total),
        };
      }),
    );
  }
}
