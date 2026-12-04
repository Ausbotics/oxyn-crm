import "server-only";
import type { ShareKind } from "@/domain/types";
import { randomToken } from "@/lib/ids";
import type { ShareListItem, ShareRecord } from "@/server/repositories/contracts/share";
import { NotificationService } from "./notification.service";
import { isTeamAdmin, type Ctx, type RepoSlice } from "./base";
import { isPublicKind, SHARE_KIND_RULES, type PublicPage } from "./share-kinds";

export type { PublicPage } from "./share-kinds";

export type Expiry = "never" | "7" | "30";

/** What a person sees in the Share menu. */
export type ShareState = {
  link: { id: string; path: string; expiresAt: string | null; views: number } | null;
  /** The older link (emails.share_token), if the email still has one. */
  legacyPath: string | null;
  mates: { id: string; name: string }[];
  canPublic: boolean;
};

export type Result<T = unknown> = ({ ok: true } & T) | { ok: false; message: string };

/** Where each kind of thing lives in the app (for notices and "open it"). */
export const hrefFor = (kind: ShareKind, targetId: string | null): string => SHARE_KIND_RULES[kind].href(targetId);

/** What sharing needs from storage (includes what the notice sender needs). */
export type ShareRepos = RepoSlice<"shares" | "members" | "organizations" | "audit" | "users" | "notifications">;

export class ShareService {
  constructor(private readonly repos: ShareRepos) {}

  /** Whether a teammate shared this thing with the signed-in person (lets a member open a teammate's email read-only). */
  async isSharedWithMe(ctx: Ctx, kind: ShareKind, targetId: string): Promise<boolean> {
    return this.repos.shares.isSharedWith(ctx.orgId, ctx.userId, kind, targetId);
  }

  private async authorize(ctx: Ctx, kind: ShareKind, targetId: string | null): Promise<Result<{ label: string }>> {
    const rule = SHARE_KIND_RULES[kind];
    if (rule.needsTarget && !targetId) return { ok: false, message: "Pick something to share first." };
    const info = await this.repos.shares.targetInfo(ctx.orgId, kind, rule.needsTarget ? targetId : null);
    if (!info) return { ok: false, message: "We couldn't find that." };
    if (!rule.canShare(ctx, info)) return { ok: false, message: rule.deniedMessage };
    return { ok: true, label: info.label };
  }

  private target(kind: ShareKind, targetId: string | null | undefined) {
    return SHARE_KIND_RULES[kind].needsTarget ? (targetId ?? null) : null;
  }

  async state(ctx: Ctx, kind: ShareKind, targetId?: string | null): Promise<Result<{ state: ShareState }>> {
    const tid = this.target(kind, targetId);
    const auth = await this.authorize(ctx, kind, tid);
    if (!auth.ok) return auth;
    const [active, legacy, active_members] = await Promise.all([
      isPublicKind(kind) ? this.repos.shares.listActivePublic(ctx.orgId, kind, tid) : [],
      kind === "email" && tid ? this.repos.shares.legacyTokenOf(ctx.orgId, tid) : null,
      this.repos.members.listActive(ctx.orgId),
    ]);
    const mine = active.find((s) => s.createdBy === ctx.userId) ?? active[0];
    return {
      ok: true,
      state: {
        link: mine?.token ? { id: mine.id, path: `/share/${mine.token}`, expiresAt: mine.expiresAt?.toISOString() ?? null, views: mine.views } : null,
        legacyPath: legacy ? `/share/${legacy}` : null,
        mates: active_members.filter((m) => m.userId !== ctx.userId).map((m) => ({ id: m.userId, name: m.name })),
        canPublic: isPublicKind(kind),
      },
    };
  }

  /** Makes a public link (replaces this person's earlier link for the same thing). Returns the path. */
  async createLink(ctx: Ctx, kind: ShareKind, targetId: string | null | undefined, expiry: Expiry): Promise<Result<{ path: string }>> {
    if (!isPublicKind(kind)) return { ok: false, message: "This can only be shared with a teammate." };
    const tid = this.target(kind, targetId);
    const auth = await this.authorize(ctx, kind, tid);
    if (!auth.ok) return auth;
    const old = await this.repos.shares.listActivePublic(ctx.orgId, kind, tid);
    await this.repos.shares.revoke(ctx.orgId, old.filter((s) => s.createdBy === ctx.userId).map((s) => s.id));
    const days = expiry === "7" ? 7 : expiry === "30" ? 30 : 0;
    const share = await this.repos.shares.create({
      orgId: ctx.orgId,
      createdBy: ctx.userId,
      kind,
      targetId: tid,
      token: randomToken(32),
      expiresAt: days ? new Date(Date.now() + days * 86_400_000) : null,
    });
    await this.repos.audit.record({ orgId: ctx.orgId, actorId: ctx.userId, action: "share.link", targetType: kind, targetId: tid ?? undefined, meta: { shareId: share.id, expires: expiry, label: auth.label } });
    return { ok: true, path: `/share/${share.token}` };
  }

  async shareWithTeammate(ctx: Ctx, kind: ShareKind, targetId: string | null | undefined, userId: string, message?: string): Promise<Result<{ name: string }>> {
    const tid = this.target(kind, targetId);
    const auth = await this.authorize(ctx, kind, tid);
    if (!auth.ok) return auth;
    if (userId === ctx.userId) return { ok: false, message: "Pick a teammate, not yourself." };
    const mate = await this.repos.members.find(ctx.orgId, userId);
    if (!mate || !mate.active) return { ok: false, message: "That person isn't on your team any more." };
    const note = message?.trim().slice(0, 500) || null;
    const share = await this.repos.shares.create({ orgId: ctx.orgId, createdBy: ctx.userId, kind, targetId: tid, recipientUserId: userId, message: note });
    await this.repos.audit.record({ orgId: ctx.orgId, actorId: ctx.userId, action: "share.teammate", targetType: kind, targetId: tid ?? undefined, meta: { shareId: share.id, to: userId, label: auth.label } });
    await new NotificationService(this.repos).notify({
      orgId: ctx.orgId,
      userId,
      kind: "share",
      title: `${ctx.userName} shared ${auth.label.replace(/^The /, "the ")} with you`,
      body: note,
      href: hrefFor(kind, tid),
    });
    return { ok: true, name: mate.name };
  }

  /** Turns off every public link for this thing that the person may turn off (an admin may turn off anyone's). */
  async stopSharing(ctx: Ctx, kind: ShareKind, targetId: string | null | undefined): Promise<Result> {
    const tid = this.target(kind, targetId);
    const auth = await this.authorize(ctx, kind, tid);
    if (!auth.ok) return auth;
    const active = await this.repos.shares.listActivePublic(ctx.orgId, kind, tid);
    const ids = active.filter((s) => isTeamAdmin(ctx) || s.createdBy === ctx.userId).map((s) => s.id);
    const n = await this.repos.shares.revoke(ctx.orgId, ids);
    if (kind === "email" && tid && (await this.repos.shares.legacyTokenOf(ctx.orgId, tid))) {
      await this.repos.shares.clearLegacyToken(ctx.orgId, tid);
    }
    if (n) await this.repos.audit.record({ orgId: ctx.orgId, actorId: ctx.userId, action: "share.revoke", targetType: kind, targetId: tid ?? undefined, meta: { count: n, label: auth.label } });
    return { ok: true };
  }

  /** Switches one share off from the Shared page (its maker or an admin). */
  async revoke(ctx: Ctx, shareId: string): Promise<Result> {
    const s = await this.repos.shares.find(ctx.orgId, shareId);
    if (!s || (s.createdBy !== ctx.userId && !isTeamAdmin(ctx))) return { ok: false, message: "We couldn't find that share." };
    const n = await this.repos.shares.revoke(ctx.orgId, [s.id]);
    if (n) await this.repos.audit.record({ orgId: ctx.orgId, actorId: ctx.userId, action: "share.revoke", targetType: s.kind, targetId: s.targetId ?? undefined, meta: { shareId: s.id } });
    return { ok: true };
  }

  listMine(ctx: Ctx): Promise<ShareListItem[]> {
    return this.repos.shares.listCreatedBy(ctx.orgId, ctx.userId, 200);
  }

  listWithMe(ctx: Ctx): Promise<ShareListItem[]> {
    return this.repos.shares.listForRecipient(ctx.orgId, ctx.userId, 200);
  }

  /**
   * What a visitor with this link may see, or null when the link is wrong, turned off or has run out.
   * `viewerId` is the signed-in person, if any: their own looks are not counted.
   * `countView: false` is for link-preview robots and virus scanners, so they don't count as someone looking.
   * A paused organization's links stop working too (the platform switched that organization off).
   */
  async openPublic(token: string, viewerId?: string | null, opts: { countView?: boolean } = {}): Promise<PublicPage | null> {
    const share = await this.repos.shares.findByToken(token);
    if (share) return this.openShare(share, viewerId, opts.countView !== false);
    // The older per-email links keep working.
    const legacy = await this.repos.shares.findEmailByLegacyToken(token);
    if (!legacy || !(await this.orgIsActive(legacy.orgId))) return null;
    const data = await this.repos.shares.emailData(legacy.orgId, legacy.id);
    return data ? { kind: "email", data } : null;
  }

  private async orgIsActive(orgId: string): Promise<boolean> {
    const org = await this.repos.organizations.findById(orgId);
    return Boolean(org && !org.suspendedAt);
  }

  private async openShare(share: ShareRecord, viewerId: string | null | undefined, countView: boolean): Promise<PublicPage | null> {
    if (share.revokedAt || (share.expiresAt && share.expiresAt.getTime() <= Date.now())) return null;
    const load = SHARE_KIND_RULES[share.kind].loadPublic;
    if (!load || !(await this.orgIsActive(share.orgId))) return null;
    // A link dies with its maker's place in the organization: removed or paused people can't keep data public.
    const maker = await this.repos.members.find(share.orgId, share.createdBy);
    if (!maker?.active) return null;
    const page = await load(this.repos, share);
    if (page && countView && viewerId !== share.createdBy) await this.repos.shares.recordView(share.id);
    return page;
  }
}
