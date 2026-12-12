import "server-only";
import {
  appUrl,
  buildMorningMessage,
  ownWebhook,
  postToSlack,
  settleInPool,
} from "@/lib/slack";
import type { OrganizationRecord, Repositories } from "@/server/repositories";
import type { Ctx } from "./base";
import { DigestService } from "./digest.service";
import { PlanService } from "@/server/plans/plan.service";
import { upgradeMessage } from "@/server/plans/plans";
import { asDue, DUE_LIST_LIMIT } from "./follow-up.service";

const PERSONAL_CONCURRENCY = 5;

export class PersonalSlackService {
  constructor(private readonly repos: Repositories) {}

  async isSet(ctx: Pick<Ctx, "orgId" | "userId">): Promise<boolean> {
    return Boolean(
      await this.repos.members.getSlackLink(ctx.orgId, ctx.userId),
    );
  }

  async save(
    ctx: Pick<Ctx, "orgId" | "userId">,
    raw: string,
  ): Promise<{ ok: true; set: boolean } | { ok: false; error: string }> {
    const value = raw.trim();
    if (!value) {
      await this.repos.members.setSlackLink(ctx.orgId, ctx.userId, null);
      return { ok: true, set: false };
    }
    if (!(await new PlanService(this.repos).has(ctx.orgId, "personalSlack")))
      return { ok: false, error: upgradeMessage("personalSlack") };
    const url = ownWebhook(value);
    if (!url)
      return {
        ok: false,
        error:
          "That isn't a Slack link. It should start with https://hooks.slack.com/services/",
      };
    await this.repos.members.setSlackLink(ctx.orgId, ctx.userId, url);
    return { ok: true, set: true };
  }

  async test(
    ctx: Pick<Ctx, "orgId" | "userId">,
  ): Promise<{
    ok: boolean;
    error?: string;
    notSetUp?: boolean;
    upgrade?: string;
  }> {
    if (!(await new PlanService(this.repos).has(ctx.orgId, "personalSlack")))
      return { ok: false, upgrade: upgradeMessage("personalSlack") };
    const url = ownWebhook(
      await this.repos.members.getSlackLink(ctx.orgId, ctx.userId),
    );
    if (!url) return { ok: false, notSetUp: true };
    const text =
      "Hello from OxynCRM. Your own morning message will show up here.";
    return postToSlack(
      url,
      [{ type: "section", text: { type: "mrkdwn", text } }],
      text,
    );
  }

  async sendMorning(
    org: OrganizationRecord,
    now: Date,
    day: string,
  ): Promise<{ sent: number; errors: string[] }> {
    if (org.suspendedAt) return { sent: 0, errors: [] };
    const people = (await this.repos.members.listSlackLinks(org.id)).filter(
      (p) => p.lastPersonalSlackOn !== day && ownWebhook(p.url),
    );
    if (people.length === 0) return { sent: 0, errors: [] };
    const digest = new DigestService(this.repos);
    const team = await digest.teamParts(org.id, org.timezone, now);
    const results = await settleInPool(
      people,
      PERSONAL_CONCURRENCY,
      async (person): Promise<{ sent: boolean; error?: string }> => {
        const [mine, extra] = await Promise.all([
          this.repos.emails
            .listDue(org.id, person.userId, now, DUE_LIST_LIMIT)
            .then((rows) => rows.map(asDue)),
          digest.forPerson(org.id, team, person.userId, now),
        ]);
        const nothing =
          mine.length === 0 &&
          !(extra.cold && extra.cold.fresh > 0) &&
          !extra.yesterday &&
          !extra.pipeline;
        if (nothing) return { sent: false };
        if (
          !(await this.repos.members.claimPersonalSlack(
            org.id,
            person.userId,
            day,
          ))
        )
          return { sent: false };
        const msg = buildMorningMessage(
          mine.length ? [{ name: person.name, items: mine }] : [],
          appUrl(),
          now,
          org.timezone,
          { ...extra, title: `Your morning at ${org.name}` },
        );
        const r = await postToSlack(
          ownWebhook(person.url),
          msg.blocks,
          msg.text,
        );
        return r.ok
          ? { sent: true }
          : { sent: false, error: r.error ?? "failed" };
      },
    );
    let sent = 0;
    const errors: string[] = [];
    results.forEach((r, i) => {
      const error =
        r.status === "rejected"
          ? "couldn't prepare the message"
          : r.value.error;
      if (r.status === "fulfilled" && r.value.sent) sent++;
      if (error) errors.push(`${people[i].name}: ${error}`.slice(0, 160));
    });
    return { sent, errors };
  }
}
