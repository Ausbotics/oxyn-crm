import "server-only";
import { accessLinkExpiry, accessLinkHoursProblem, accessLinkPerson, type AccessLinkRecord } from "@/lib/access-links";
import { env } from "@/env";
import { logError } from "@/lib/log";
import type { Repositories } from "@/server/repositories";
import { TutorialLinkError, tutorialLinksFromEnv, type TutorialLinksClient } from "@/server/tutorial/client";
import type { Ctx } from "./base";

/** A problem worth telling the person, in words they can act on. */
export class AccessLinkError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "AccessLinkError";
  }
}

const NOT_SET_UP = "Access links aren't set up yet. Ask whoever runs OxynCRM to add the tutorial site settings.";
const NO_LEAD = "That lead is no longer in the list.";
const NO_LINK = "That link is no longer in the list.";

/** Words for the person, from what the tutorial site said. Details go to the log. */
function say(err: TutorialLinkError, what: string): string {
  switch (err.code) {
    case "unauthorized":
    case "not_configured":
      return "The tutorial site didn't accept OxynCRM's key. Ask whoever runs OxynCRM to check the tutorial site settings.";
    case "network":
      return `${err.message}. Please try again.`;
    case "bad_request":
      // The tutorial site's words, e.g. "expiresAt must be within 30 days".
      return `The tutorial site refused the link: ${err.message}`;
    default:
      return `Couldn't ${what} just now. Please try again.`;
  }
}

/**
 * Access links to the tutorial site, made from a lead's page. Only organizations listed in TUTORIAL_LINKS_ORG_IDS get
 * them; any member of such an organization can make and revoke them for its leads. The tutorial site owns each link;
 * the maker picks how long it lasts, up to 30 days.
 */
export class AccessLinkService {
  private readonly client: TutorialLinksClient | null;
  private readonly orgIds: ReadonlySet<string>;

  constructor(
    private readonly repos: Repositories,
    client?: TutorialLinksClient | null,
    orgIds?: readonly string[],
  ) {
    this.client = client === undefined ? tutorialLinksFromEnv() : client;
    this.orgIds = new Set(orgIds ?? env.tutorialLinks.orgIds);
  }

  /** Whether this organization gets access links. */
  configured(ctx: Pick<Ctx, "orgId">): boolean {
    return this.client !== null && this.orgIds.has(ctx.orgId);
  }

  private clientFor(ctx: Ctx): TutorialLinksClient {
    if (!this.client || !this.configured(ctx)) throw new AccessLinkError(NOT_SET_UP);
    return this.client;
  }

  async list(ctx: Ctx, leadId: string, limit = 20): Promise<AccessLinkRecord[]> {
    if (!this.configured(ctx)) return [];
    return this.repos.accessLinks.list(ctx.orgId, leadId, Math.min(50, Math.max(1, limit)));
  }

  /** Make a link that lasts `hours` (whole hours, 1 to 30 days). */
  async create(ctx: Ctx, leadId: string, hours: number): Promise<AccessLinkRecord> {
    const client = this.clientFor(ctx);
    const problem = accessLinkHoursProblem(hours);
    if (problem) throw new AccessLinkError(problem);
    const lead = await this.repos.leads.find(ctx.orgId, leadId);
    if (!lead) throw new AccessLinkError(NO_LEAD);
    const person = accessLinkPerson(lead);
    let link;
    try {
      link = await client.create(person, accessLinkExpiry(hours));
    } catch (err) {
      if (!(err instanceof TutorialLinkError)) throw err;
      logError(`[access-links] couldn't make a link (${err.code})`, err);
      throw new AccessLinkError(say(err, "make the link"));
    }
    const kept = await this.repos.accessLinks.add(ctx.orgId, {
      id: link.id,
      leadId: lead.id,
      person: link.person,
      url: link.url,
      createdBy: ctx.userId,
      createdAt: link.createdAt,
      expiresAt: link.expiresAt,
    });
    if (!kept) {
      // The lead went away while the link was being made: don't leave a working link nobody can see.
      await client.revoke(link.id).catch((err) => logError("[access-links] couldn't revoke an unkept link", err));
      throw new AccessLinkError(NO_LEAD);
    }
    await this.audit(ctx, "lead.access_link.create", lead.id, { linkId: link.id, person: link.person, expiresAt: link.expiresAt.toISOString() });
    const saved = await this.repos.accessLinks.find(ctx.orgId, link.id);
    if (!saved) throw new AccessLinkError(NO_LINK);
    return saved;
  }

  async revoke(ctx: Ctx, linkId: string): Promise<void> {
    const client = this.clientFor(ctx);
    const link = await this.repos.accessLinks.find(ctx.orgId, linkId);
    if (!link) throw new AccessLinkError(NO_LINK);
    if (link.revokedAt) return;
    let at = new Date();
    try {
      at = (await client.revoke(link.id)).revokedAt;
    } catch (err) {
      // The tutorial site no longer knows the link, so it can't open anything: mark it revoked here too.
      if (!(err instanceof TutorialLinkError)) throw err;
      if (err.code !== "not_found") {
        logError(`[access-links] couldn't revoke a link (${err.code})`, err);
        throw new AccessLinkError(say(err, "revoke the link"));
      }
    }
    if (await this.repos.accessLinks.markRevoked(ctx.orgId, link.id, ctx.userId, at))
      await this.audit(ctx, "lead.access_link.revoke", link.leadId, { linkId: link.id, person: link.person });
  }

  private async audit(ctx: Ctx, action: string, leadId: string, meta: Record<string, unknown>): Promise<void> {
    await this.repos.audit
      .record({ orgId: ctx.orgId, actorId: ctx.userId, action, targetType: "lead", targetId: leadId, meta })
      .catch((err) => logError(`[access-links] couldn't write the audit line ${action}`, err));
  }
}
