import "server-only";
import type { OrganizationRecord, Repositories } from "@/server/repositories";
import {
  appUrl,
  buildMorningMessage,
  envWebhook,
  ownWebhook,
  postToSlack,
  type PersonDue,
} from "@/lib/slack";
import type { Ctx } from "./base";
import { DigestService, digestIsEmpty } from "./digest.service";
import { PlanService } from "@/server/plans/plan.service";
import { upgradeMessage } from "@/server/plans/plans";
import { asDue, DUE_LIST_LIMIT } from "./follow-up.service";

export type MorningResult = {
  posted: boolean;
  people: number;
  items: number;
  error?: string;
};

export class SlackDeliveryService {
  constructor(private readonly repos: Repositories) {}

  async webhookFor(orgId: string): Promise<string | null> {
    const org = await this.repos.organizations.findById(orgId);
    if (!org || org.suspendedAt) return null;
    const own = ownWebhook(org.slackWebhookUrl);
    if (own) return own;
    return (await this.envWebhookUsable()) ? envWebhook() : null;
  }

  async envWebhookUsable(): Promise<boolean> {
    if (!envWebhook()) return false;
    return (
      (await this.repos.organizations.platformTotals()).organizations === 1
    );
  }

  async dueByPerson(
    orgId: string,
    now: Date,
  ): Promise<(PersonDue & { userId: string })[]> {
    const team = await this.repos.members.listActive(orgId);
    const groups = await Promise.all(
      team.map(async (m) => ({
        userId: m.userId,
        name: m.name,
        items: (
          await this.repos.emails.listDue(orgId, m.userId, now, DUE_LIST_LIMIT)
        ).map(asDue),
      })),
    );
    return groups.filter((g) => g.items.length > 0);
  }

  async sendTest(
    ctx: Ctx,
  ): Promise<{ ok: boolean; error?: string; notSetUp?: boolean; upgrade?: string }> {
    if (ctx.role !== "admin")
      return { ok: false, error: "Only an admin can do this" };
    if (!(await new PlanService(this.repos).has(ctx.orgId, "slackMorning")))
      return { ok: false, upgrade: upgradeMessage("slackMorning") };
    const url = await this.webhookFor(ctx.orgId);
    if (!url) return { ok: false, notSetUp: true };
    const text =
      "Hello from OxynCRM. Your morning digest (follow-ups due, leads gone quiet, yesterday's league) will show up here.";
    const r = await postToSlack(
      url,
      [{ type: "section", text: { type: "mrkdwn", text } }],
      text,
    );
    if (r.ok) await this.audit(ctx, "slack.test");
    return r;
  }

  async sendToday(
    ctx: Ctx,
    now: Date = new Date(),
  ): Promise<MorningResult & { notSetUp?: boolean; upgrade?: string }> {
    if (ctx.role !== "admin")
      return {
        posted: false,
        people: 0,
        items: 0,
        error: "Only an admin can do this",
      };
    if (!(await new PlanService(this.repos).has(ctx.orgId, "slackMorning")))
      return {
        posted: false,
        people: 0,
        items: 0,
        upgrade: upgradeMessage("slackMorning"),
      };
    const org = await this.repos.organizations.findById(ctx.orgId);
    const url = await this.webhookFor(ctx.orgId);
    if (!org || !url)
      return { posted: false, people: 0, items: 0, notSetUp: true };
    const r = await this.postMorningList(org, url, now);
    if (r.posted) await this.audit(ctx, "slack.send_today", { items: r.items });
    return r;
  }

  async postMorningList(
    org: OrganizationRecord,
    url: string,
    now: Date,
    groups?: PersonDue[],
  ): Promise<MorningResult> {
    const list = groups ?? (await this.dueByPerson(org.id, now));
    const items = list.reduce((n, g) => n + g.items.length, 0);
    const extra = await new DigestService(this.repos).extras(
      org.id,
      org.timezone,
      now,
    );
    if (list.length === 0 && digestIsEmpty(extra))
      return { posted: false, people: 0, items: 0 };
    const msg = buildMorningMessage(list, appUrl(), now, org.timezone, extra);
    const res = await postToSlack(url, msg.blocks, msg.text);
    return {
      posted: res.ok,
      people: list.length,
      items,
      error: res.ok ? undefined : res.error,
    };
  }

  private async audit(
    ctx: Ctx,
    action: string,
    meta?: Record<string, unknown>,
  ) {
    await this.repos.audit
      .record({
        orgId: ctx.orgId,
        actorId: ctx.userId,
        action,
        targetType: "organization",
        targetId: ctx.orgId,
        meta,
      })
      .catch(() => undefined);
  }
}
