import type { ShareKind } from "@/domain/types";
import { levelFor, points } from "@/lib/game";
import type {
  EmailShareData,
  ReportData,
  ShareRecord,
  ShareTargetInfo,
} from "@/server/repositories/contracts/share";
import { isTeamAdmin, type Ctx, type RepoSlice } from "./base";

export type PublicPage =
  | { kind: "email"; data: EmailShareData }
  | {
      kind: "leaderboard";
      rows: {
        name: string;
        points: number;
        level: number;
        position: number;
        sent: number;
        leadEmails: number;
      }[];
    }
  | { kind: "report"; data: ReportData; orgName: string; days: number };

export type ShareKindRule = {
  href(targetId: string | null): string;
  needsTarget: boolean;
  canShare(ctx: Ctx, target: ShareTargetInfo): boolean;
  deniedMessage: string;
  loadPublic?(
    repos: RepoSlice<"shares" | "members" | "organizations">,
    share: ShareRecord,
  ): Promise<PublicPage | null>;
};

const anyone = () => true;

export const SHARE_KIND_RULES: Record<ShareKind, ShareKindRule> = {
  email: {
    href: (id) => `/emails/${id}`,
    needsTarget: true,
    canShare: (ctx, t) => t.ownerId === ctx.userId || isTeamAdmin(ctx),
    deniedMessage:
      "Only the person who sent this email, or an admin, can share it.",
    async loadPublic(repos, share) {
      if (!share.targetId) return null;
      const data = await repos.shares.emailData(share.orgId, share.targetId);
      return data ? { kind: "email", data } : null;
    },
  },
  lead: {
    href: () => "/leads",
    needsTarget: true,
    canShare: anyone,
    deniedMessage: "",
  },
  leaderboard: {
    href: () => "/leaderboard",
    needsTarget: false,
    canShare: anyone,
    deniedMessage: "",
    async loadPublic(repos, share) {
      const rows = await repos.shares.leaderboardData(share.orgId);
      const scored = rows
        .map((r) => ({
          name: r.name,
          points: points(r),
          sent: r.sent,
          leadEmails: r.leadEmails,
        }))
        .sort((a, b) => b.points - a.points || a.name.localeCompare(b.name));
      return {
        kind: "leaderboard",
        rows: scored.map((r, i) => ({
          ...r,
          level: levelFor(r.points).level,
          position: i + 1,
        })),
      };
    },
  },
  report: {
    href: () => "/insights",
    needsTarget: false,
    canShare: (ctx) => isTeamAdmin(ctx),
    deniedMessage: "Only an owner or admin can share the team report.",
    async loadPublic(repos, share) {
      const maker = await repos.members.find(share.orgId, share.createdBy);
      if (!maker || maker.role === "member") return null;
      const [data, org] = await Promise.all([
        repos.shares.reportData(share.orgId, 30),
        repos.organizations.findById(share.orgId),
      ]);
      return { kind: "report", data, orgName: org?.name ?? "", days: 30 };
    },
  },
};

export const isPublicKind = (kind: ShareKind) =>
  Boolean(SHARE_KIND_RULES[kind].loadPublic);
