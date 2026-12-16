import "server-only";
import { isSlackWebhook } from "@/lib/slack";
import type { SlackInstall } from "@/server/slack/oauth";
import type { OrganizationRecord, Repositories } from "@/server/repositories";
import type { Ctx } from "./base";
import { TeamError } from "./team.service";

export { TeamError as OrganizationError };

const SLUG_RE = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

export function slugify(name: string): string {
  return (
    name
      .normalize("NFKD")
      .replace(/[̀-ͯ]/g, "")
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "")
      .slice(0, 40)
      .replace(/-+$/g, "") || "team"
  );
}

export function isTimeZone(tz: string): boolean {
  try {
    new Intl.DateTimeFormat("en-US", { timeZone: tz });
    return true;
  } catch {
    return false;
  }
}

export class OrganizationService {
  constructor(private readonly repos: Repositories) {}

  private async freeSlug(base: string): Promise<string> {
    if (!(await this.repos.organizations.slugTaken(base))) return base;
    for (let i = 2; i < 50; i++) {
      const s = `${base}-${i}`;
      if (!(await this.repos.organizations.slugTaken(s))) return s;
    }
    return `${base}-${Math.random().toString(36).slice(2, 8)}`;
  }

  async create(person: { id: string }, input: { name: string; timezone?: string }): Promise<OrganizationRecord> {
    const name = input.name.trim().replace(/\s+/g, " ").slice(0, 60);
    if (name.length < 2) throw new TeamError("Give your organization a name (at least 2 letters).");
    const timezone = input.timezone && isTimeZone(input.timezone) ? input.timezone : undefined;
    const slug = await this.freeSlug(slugify(name));
    const org = await this.repos.organizations.create({ name, slug, timezone, ownerId: person.id });
    await this.repos.audit.record({ orgId: org.id, actorId: person.id, action: "org.create", targetType: "organization", targetId: org.id, meta: { name, slug } });
    return org;
  }

  async get(ctx: Ctx): Promise<OrganizationRecord> {
    const org = await this.repos.organizations.findById(ctx.orgId);
    if (!org) throw new TeamError("This organization doesn't exist any more.");
    return org;
  }

  /** slackWebhookUrl undefined leaves the Slack link as it is (the form hides the box once "Add to Slack" connected it). */
  async update(ctx: Ctx, input: { name: string; slug: string; timezone: string; slackWebhookUrl?: string }): Promise<{ field?: string }> {
    if (ctx.orgRole !== "owner" && ctx.orgRole !== "admin") throw new TeamError("Only owners and admins can change these settings.");
    const before = await this.get(ctx);
    const name = input.name.trim().replace(/\s+/g, " ").slice(0, 60);
    const slug = input.slug.trim().toLowerCase();
    const timezone = input.timezone.trim();
    const slack = input.slackWebhookUrl?.trim();
    const fail = (field: string, msg: string) => Object.assign(new TeamError(msg), { field });
    if (name.length < 2) throw fail("name", "Give your organization a name (at least 2 letters).");
    if (!SLUG_RE.test(slug) || slug.length < 2 || slug.length > 40) throw fail("slug", "Use 2 to 40 small letters, numbers and dashes, like acme-sales.");
    if (slug !== before.slug && (await this.repos.organizations.slugTaken(slug))) throw fail("slug", "Another organization already uses that. Try adding a word.");
    if (!isTimeZone(timezone)) throw fail("timezone", "Pick a time zone from the list.");
    if (slack && !isSlackWebhook(slack)) throw fail("slack", "A Slack link starts with https://hooks.slack.com/. Copy it from Slack's Incoming Webhooks page.");

    const patch = { name, slug, timezone, ...(slack === undefined ? {} : { slackWebhookUrl: slack || null }) };
    const changed = Object.fromEntries(
      Object.entries(patch).filter(([k, v]) => before[k as keyof typeof patch] !== v),
    ) as Partial<typeof patch>;
    if (!Object.keys(changed).length) return {};
    await this.repos.organizations.update(ctx.orgId, changed);
    const meta = Object.fromEntries(Object.entries(changed).map(([k, v]) => [k, k === "slackWebhookUrl" ? (v ? "set" : "removed") : v]));
    await this.repos.audit.record({ orgId: ctx.orgId, actorId: ctx.userId, action: "org.settings", targetType: "organization", targetId: ctx.orgId, meta });
    return {};
  }

  /** Saves the link Slack gave back after "Add to Slack". The caller has checked the person may manage orgId. */
  async connectSlack(orgId: string, actorId: string, install: SlackInstall): Promise<void> {
    await this.repos.organizations.setSlackConnection(orgId, install);
    await this.repos.audit.record({
      orgId,
      actorId,
      action: "slack.connect",
      targetType: "organization",
      targetId: orgId,
      meta: { team: install.teamName, channel: install.channel },
    });
  }

  /** Forgets the organization's Slack link, however it was set. The app stays in Slack until someone removes it there. */
  async disconnectSlack(ctx: Ctx): Promise<void> {
    if (ctx.orgRole !== "owner" && ctx.orgRole !== "admin") throw new TeamError("Only owners and admins can change these settings.");
    const before = await this.get(ctx);
    if (!before.slackWebhookUrl) return;
    await this.repos.organizations.setSlackConnection(ctx.orgId, null);
    await this.repos.audit.record({
      orgId: ctx.orgId,
      actorId: ctx.userId,
      action: "slack.disconnect",
      targetType: "organization",
      targetId: ctx.orgId,
      meta: { team: before.slackTeamName, channel: before.slackChannel },
    });
  }

  async delete(ctx: Ctx, typedName: string): Promise<void> {
    if (ctx.orgRole !== "owner") throw new TeamError("Only an owner can delete the organization.");
    const org = await this.get(ctx);
    if (typedName.trim() !== org.name) throw new TeamError(`Type the name exactly as it is shown: ${org.name}`);
    await this.repos.organizations.delete(ctx.orgId);
    await this.repos.audit.record({ orgId: null, actorId: ctx.userId, action: "org.delete", targetType: "organization", targetId: org.id, meta: { name: org.name, slug: org.slug } });
  }
}
