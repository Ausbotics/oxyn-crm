import "server-only";
import type { OrganizationRecord, Repositories } from "@/server/repositories";
import { appUrl, buildMorningMessage, envWebhook, ownWebhook, postToSlack, type PersonDue } from "@/lib/slack";
import type { Ctx } from "./base";
import { DigestService, digestIsEmpty } from "./digest.service";
import { asDue, DUE_LIST_LIMIT } from "./follow-up.service";

/** Posting the morning list to an organization's Slack channel (and the checks around the Slack link). */
export type MorningResult = { posted: boolean; people: number; items: number; error?: string };

export class SlackDeliveryService {
  constructor(private readonly repos: Repositories) {}

  /**
   * The Slack link this organization posts to: its own, else the app-wide SLACK_WEBHOOK_URL, but that one
   * only when this is the only organization (so one organization's list can never land in another's channel).
   */
  async webhookFor(orgId: string): Promise<string | null> {
    const org = await this.repos.organizations.findById(orgId);
    if (!org || org.suspendedAt) return null;
    // Only a real Slack address is ever posted to, even if something else was saved earlier.
    const own = ownWebhook(org.slackWebhookUrl);
    if (own) return own;
    return (await this.envWebhookUsable()) ? envWebhook() : null;
  }

  /** True when the app-wide SLACK_WEBHOOK_URL is set and there is exactly one organization (so it can't mix lists). */
  async envWebhookUsable(): Promise<boolean> {
    if (!envWebhook()) return false;
    return (await this.repos.organizations.platformTotals()).organizations === 1;
  }

  /** Each active member of the organization with their due reminders (only people with something due). */
  async dueByPerson(orgId: string, now: Date): Promise<(PersonDue & { userId: string })[]> {
    const team = await this.repos.members.listActive(orgId);
    const groups = await Promise.all(
      team.map(async (m) => ({ userId: m.userId, name: m.name, items: (await this.repos.emails.listDue(orgId, m.userId, now, DUE_LIST_LIMIT)).map(asDue) })),
    );
    return groups.filter((g) => g.items.length > 0);
  }

  /** A short hello to check the link works (org admins only). */
  async sendTest(ctx: Ctx): Promise<{ ok: boolean; error?: string; notSetUp?: boolean }> {
    if (ctx.role !== "admin") return { ok: false, error: "Only an admin can do this" };
    const url = await this.webhookFor(ctx.orgId);
    if (!url) return { ok: false, notSetUp: true };
    const text = "Hello from OxynCRM. Your morning digest (follow-ups due, leads gone quiet, yesterday's league) will show up here.";
    const r = await postToSlack(url, [{ type: "section", text: { type: "mrkdwn", text } }], text);
    if (r.ok) await this.audit(ctx, "slack.test");
    return r;
  }

  /** Posts today's list for this organization now (org admins only). */
  async sendToday(ctx: Ctx, now: Date = new Date()): Promise<MorningResult & { notSetUp?: boolean }> {
    if (ctx.role !== "admin") return { posted: false, people: 0, items: 0, error: "Only an admin can do this" };
    const org = await this.repos.organizations.findById(ctx.orgId);
    const url = await this.webhookFor(ctx.orgId);
    if (!org || !url) return { posted: false, people: 0, items: 0, notSetUp: true };
    const r = await this.postMorningList(org, url, now);
    if (r.posted) await this.audit(ctx, "slack.send_today", { items: r.items });
    return r;
  }

  async postMorningList(org: OrganizationRecord, url: string, now: Date, groups?: PersonDue[]): Promise<MorningResult> {
    const list = groups ?? (await this.dueByPerson(org.id, now));
    const items = list.reduce((n, g) => n + g.items.length, 0);
    // The follow-ups, plus leads that went quiet and yesterday's league. Nothing at all to say means no post.
    const extra = await new DigestService(this.repos).extras(org.id, org.timezone, now);
    if (list.length === 0 && digestIsEmpty(extra)) return { posted: false, people: 0, items: 0 };
    const msg = buildMorningMessage(list, appUrl(), now, org.timezone, extra);
    const res = await postToSlack(url, msg.blocks, msg.text);
    return { posted: res.ok, people: list.length, items, error: res.ok ? undefined : res.error };
  }

  private async audit(ctx: Ctx, action: string, meta?: Record<string, unknown>) {
    await this.repos.audit.record({ orgId: ctx.orgId, actorId: ctx.userId, action, targetType: "organization", targetId: ctx.orgId, meta }).catch(() => undefined);
  }
}
