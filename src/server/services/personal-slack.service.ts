import "server-only";
import { appUrl, buildMorningMessage, ownWebhook, postToSlack } from "@/lib/slack";
import type { Repositories } from "@/server/repositories";
import type { Ctx } from "./base";
import { DigestService } from "./digest.service";
import { asDue, DUE_LIST_LIMIT } from "./follow-up.service";

/**
 * Each person's own Slack link, per organization: they paste a Slack "Incoming Webhook" address that posts to their own
 * direct messages (or any channel they choose) and get their own morning message there: their follow-ups due,
 * their leads that went quiet, the pipeline and yesterday's league. Nobody sees or changes anyone else's link,
 * and a link only ever gets that one organization's numbers.
 */
export class PersonalSlackService {
  constructor(private readonly repos: Repositories) {}

  /** Whether this person has a link here (the address itself is never shown again). */
  async isSet(ctx: Pick<Ctx, "orgId" | "userId">): Promise<boolean> {
    return Boolean(await this.repos.members.getSlackLink(ctx.orgId, ctx.userId));
  }

  /** Saves the link (only a real Slack address is accepted) or removes it when empty. */
  async save(ctx: Pick<Ctx, "orgId" | "userId">, raw: string): Promise<{ ok: true; set: boolean } | { ok: false; error: string }> {
    const value = raw.trim();
    if (!value) {
      await this.repos.members.setSlackLink(ctx.orgId, ctx.userId, null);
      return { ok: true, set: false };
    }
    const url = ownWebhook(value);
    if (!url) return { ok: false, error: "That isn't a Slack link. It should start with https://hooks.slack.com/services/" };
    await this.repos.members.setSlackLink(ctx.orgId, ctx.userId, url);
    return { ok: true, set: true };
  }

  /** A short hello to check the link works. */
  async test(ctx: Pick<Ctx, "orgId" | "userId">): Promise<{ ok: boolean; error?: string; notSetUp?: boolean }> {
    const url = ownWebhook(await this.repos.members.getSlackLink(ctx.orgId, ctx.userId));
    if (!url) return { ok: false, notSetUp: true };
    const text = "Hello from OxynCRM. Your own morning message will show up here.";
    return postToSlack(url, [{ type: "section", text: { type: "mrkdwn", text } }], text);
  }

  /** The daily job: every person of this organization with a link gets their own message (nothing to say = nothing sent). Returns how many were sent. */
  async sendMorning(orgId: string, now: Date): Promise<{ sent: number; errors: string[] }> {
    const org = await this.repos.organizations.findById(orgId);
    if (!org || org.suspendedAt) return { sent: 0, errors: [] };
    const digest = new DigestService(this.repos);
    let sent = 0;
    const errors: string[] = [];
    for (const person of await this.repos.members.listSlackLinks(orgId)) {
      const url = ownWebhook(person.url);
      if (!url) continue;
      const mine = (await this.repos.emails.listDue(orgId, person.userId, now, DUE_LIST_LIMIT)).map(asDue);
      const extra = await digest.extras(orgId, org.timezone, now, { heldBy: person.userId });
      const nothing = mine.length === 0 && !(extra.cold && extra.cold.fresh > 0) && !extra.yesterday && !extra.pipeline;
      if (nothing) continue;
      const msg = buildMorningMessage(mine.length ? [{ name: person.name, items: mine }] : [], appUrl(), now, org.timezone, { ...extra, title: `Your morning at ${org.name}` });
      const r = await postToSlack(url, msg.blocks, msg.text);
      if (r.ok) sent++;
      else errors.push(`${person.name}: ${r.error ?? "failed"}`.slice(0, 160));
    }
    return { sent, errors };
  }
}
