import "server-only";
import type { NotifyPrefs } from "@/domain/types";
import type { Repositories } from "@/server/repositories";
import type { RepoSlice } from "./base";
import type { NotificationKind } from "@/server/repositories/contracts/notification";

/** Which preference switch controls each kind of notice ("system" can't be turned off). */
const PREF_FOR: Record<NotificationKind, keyof NotifyPrefs | null> = {
  // Only older notices have these two kinds; new ones are never made.
  open: null,
  click: null,
  follow_up: "followUps",
  lead: "leads",
  team: "team",
  share: "shares",
  system: null,
};

/** Sends in-app notices, respecting each person's choices in Settings → Notifications. */
export class NotificationService {
  constructor(private readonly repos: RepoSlice<"users" | "notifications" | "members">) {}

  /** Sends one notice unless the person turned that kind off. Never throws: a notice must not break the action that caused it. */
  async notify(n: { orgId: string | null; userId: string; kind: NotificationKind; title: string; body?: string | null; href?: string | null }) {
    try {
      const pref = PREF_FOR[n.kind];
      if (pref) {
        const user = await this.repos.users.findById(n.userId);
        if (!user || user.notifyPrefs[pref] === false) return;
      }
      await this.repos.notifications.create(n);
    } catch (err) {
      console.error("[openrate] could not send notice", err);
    }
  }

  /** The same notice to several people (for example every admin of an organization). */
  async notifyMany(userIds: string[], n: Omit<Parameters<NotificationService["notify"]>[0], "userId">) {
    await Promise.all([...new Set(userIds)].map((userId) => this.notify({ ...n, userId })));
  }

  async notifyOrgAdmins(orgId: string, n: Omit<Parameters<NotificationService["notify"]>[0], "userId" | "orgId">, exceptUserId?: string) {
    const admins = (await this.repos.members.listActive(orgId)).filter((m) => m.role !== "member" && m.userId !== exceptUserId);
    await this.notifyMany(admins.map((m) => m.userId), { ...n, orgId });
  }

  /** Reads for the bell and the Notifications page, always for the person's own notices. */
  list(userId: string, opts: Parameters<Repositories["notifications"]["list"]>[1]) {
    return this.repos.notifications.list(userId, opts);
  }

  unreadCount(userId: string, orgId: string) {
    return this.repos.notifications.unreadCount(userId, orgId);
  }

  markRead(userId: string, ids: string[]) {
    return this.repos.notifications.markRead(userId, ids);
  }

  markAllRead(userId: string, orgId: string) {
    return this.repos.notifications.markAllRead(userId, orgId);
  }

  delete(userId: string, id: string) {
    return this.repos.notifications.delete(userId, id);
  }
}
