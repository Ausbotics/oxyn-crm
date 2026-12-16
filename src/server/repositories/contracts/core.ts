import type { NotifyPrefs, OrgRole, PlatformRole } from "@/domain/types";

export type UserRecord = {
  id: string;
  email: string;
  name: string;
  image: string | null;
  platformRole: PlatformRole;
  active: boolean;
  createdAt: Date;
  onboardedAt: Date | null;
  seenGuides: string[];
  notifyPrefs: NotifyPrefs;
};

export type UserSettings = {
  followUpAuto: boolean;
  followUpDays: number;
  followUpIf: "always";
  dailyGoal: number;
};

export interface UserRepository {
  findById(id: string): Promise<UserRecord | null>;
  findByEmail(email: string): Promise<UserRecord | null>;
  emailTaken(email: string, exceptId?: string): Promise<boolean>;
  updateProfile(
    id: string,
    patch: { name?: string; email?: string; image?: string | null },
  ): Promise<boolean>;
  setActive(id: string, active: boolean): Promise<void>;
  getSettings(id: string): Promise<UserSettings>;
  updateSettings(id: string, patch: Partial<UserSettings>): Promise<void>;
  markOnboarded(id: string): Promise<void>;
  markGuideSeen(id: string, key: string): Promise<void>;
  resetGuides(id: string): Promise<void>;
  setNotifyPrefs(id: string, prefs: NotifyPrefs): Promise<void>;
  credentialHash(id: string): Promise<string | null>;
  setCredentialHash(id: string, hash: string): Promise<void>;
  hasPassword(email: string): Promise<boolean>;
}

export interface PlatformUserRepository {
  listAll(opts: { search?: string; limit: number; offset: number }): Promise<{
    rows: (UserRecord & { orgCount: number; banned: boolean })[];
    total: number;
  }>;
  deleteForever(id: string): Promise<void>;
  makeSuperAdmin(id: string): Promise<void>;
  revokeSessions(id: string): Promise<void>;
  setBanned(id: string, banned: boolean, reason?: string | null): Promise<void>;
  setPlatformRole(id: string, role: PlatformRole): Promise<void>;
}

export type OrganizationRecord = {
  id: string;
  name: string;
  slug: string;
  logo: string | null;
  createdAt: Date;
  slackWebhookUrl: string | null;
  /** Filled in when the link came from "Add to Slack"; null for a link pasted by hand. */
  slackTeamName: string | null;
  slackChannel: string | null;
  slackConfigUrl: string | null;
  timezone: string;
  suspendedAt: Date | null;
  /** When the free trial of the top plan ends (null: never had one). */
  trialEndsAt: Date | null;
};

export type OrganizationRunState = OrganizationRecord & {
  lastMorningPostOn: string | null;
  lastWeeklySummaryWeek: string | null;
};

export type OrganizationSummary = OrganizationRecord & {
  memberCount: number;
  emailCount: number;
  leadCount: number;
  ownerEmail: string | null;
};

export interface OrganizationRepository {
  create(input: {
    name: string;
    slug: string;
    timezone?: string;
    ownerId: string;
  }): Promise<OrganizationRecord>;
  findById(id: string): Promise<OrganizationRecord | null>;
  findBySlug(slug: string): Promise<OrganizationRecord | null>;
  slugTaken(slug: string): Promise<boolean>;
  update(
    id: string,
    patch: Partial<
      Pick<
        OrganizationRecord,
        "name" | "slug" | "logo" | "slackWebhookUrl" | "timezone"
      >
    >,
  ): Promise<void>;
  /** Saves the link "Add to Slack" made, with where it posts; null forgets the link. */
  setSlackConnection(
    id: string,
    connection: {
      url: string;
      teamName: string | null;
      channel: string | null;
      configUrl: string | null;
    } | null,
  ): Promise<void>;
  setSuspended(id: string, suspended: boolean): Promise<void>;
  delete(id: string): Promise<void>;
  listWithSlack(): Promise<OrganizationRecord[]>;
  listByIds(ids: string[]): Promise<OrganizationRunState[]>;
  claimMorningPost(id: string, day: string): Promise<boolean>;
  claimWeeklySummary(id: string, week: string): Promise<boolean>;
  listAll(opts: {
    search?: string;
    limit: number;
    offset: number;
  }): Promise<{ rows: OrganizationSummary[]; total: number }>;
  platformTotals(): Promise<{
    organizations: number;
    users: number;
    emails: number;
    leads: number;
    leadsContacted: number;
  }>;
}

export type MemberRecord = {
  memberId: string;
  userId: string;
  orgId: string;
  name: string;
  email: string;
  role: OrgRole;
  active: boolean;
  paused: boolean;
  joinedAt: Date;
};

export type MembershipRecord = {
  orgId: string;
  name: string;
  slug: string;
  role: OrgRole;
  suspended: boolean;
  paused: boolean;
  joinedAt: Date;
};

export interface MemberRepository {
  list(orgId: string): Promise<MemberRecord[]>;
  listActive(orgId: string): Promise<MemberRecord[]>;
  find(orgId: string, userId: string): Promise<MemberRecord | null>;
  setRole(orgId: string, userId: string, role: OrgRole): Promise<void>;
  remove(orgId: string, userId: string): Promise<void>;
  countOwners(orgId: string): Promise<number>;
  setPaused(orgId: string, userId: string, paused: boolean): Promise<void>;
  listForUser(userId: string): Promise<MembershipRecord[]>;
  getSlackLink(orgId: string, userId: string): Promise<string | null>;
  setSlackLink(
    orgId: string,
    userId: string,
    url: string | null,
  ): Promise<void>;
  listSlackLinks(orgId: string): Promise<
    {
      userId: string;
      name: string;
      role: OrgRole;
      url: string;
      lastPersonalSlackOn: string | null;
    }[]
  >;
  claimPersonalSlack(
    orgId: string,
    userId: string,
    day: string,
  ): Promise<boolean>;
  orgIdsWithSlackLinks(): Promise<string[]>;
}

export type AuditEntry = {
  id: number;
  orgId: string | null;
  orgName: string | null;
  actorId: string | null;
  actorName: string | null;
  action: string;
  targetType: string | null;
  targetId: string | null;
  meta: Record<string, unknown> | null;
  createdAt: Date;
};

export type InvitationStatus = "pending" | "accepted" | "rejected" | "canceled";

export type InvitationRecord = {
  id: string;
  orgId: string;
  email: string;
  role: OrgRole;
  status: InvitationStatus;
  inviterId: string;
  inviterName: string | null;
  expiresAt: Date;
  createdAt: Date;
  /** The secret that goes in the invite link (/invite/<linkToken>). Older invites use their id. */
  linkToken: string;
};

export type InvitationDetail = InvitationRecord & {
  orgName: string;
  orgSlug: string;
  orgSuspended: boolean;
  inviterEmail: string | null;
};

export interface InvitationRepository {
  create(input: {
    orgId: string;
    email: string;
    role: OrgRole;
    inviterId: string;
    expiresAt: Date;
  }): Promise<InvitationRecord>;
  listPending(orgId: string): Promise<InvitationRecord[]>;
  findInOrg(orgId: string, id: string): Promise<InvitationRecord | null>;
  /** By the secret token from the invite link. */
  findDetail(token: string): Promise<InvitationDetail | null>;
  /** By row id, for server code that already holds a trusted id. */
  findDetailById(id: string): Promise<InvitationDetail | null>;
  setStatus(orgId: string, id: string, status: InvitationStatus): Promise<void>;
  cancelPendingFor(orgId: string, email: string): Promise<void>;
}

export interface AuditRepository {
  /**
   * For a deleted account: drop the person's name, email and earlier values from entries about them, and the
   * IP address and browser from entries they made. What happened, and when, stays.
   */
  forgetPerson(userId: string): Promise<void>;
  record(entry: {
    orgId: string | null;
    actorId: string | null;
    action: string;
    targetType?: string;
    targetId?: string;
    meta?: Record<string, unknown>;
  }): Promise<void>;
  list(
    orgId: string | null,
    opts: { limit: number; offset?: number },
  ): Promise<AuditEntry[]>;
}
