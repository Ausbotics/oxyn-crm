import type { NotifyPrefs, OrgRole, PlatformRole } from "@/domain/types";

/**
 * Repository contracts: what the app needs from storage, with no mention of how it is stored.
 * Services and pages depend on these interfaces only (Dependency Inversion). To move to another
 * database or ORM, write a new folder of classes that implement them (like ../drizzle) and point
 * src/server/repositories/index.ts at it. Nothing else changes.
 *
 * Rule for every method that reads tenant data: it takes the organization id and never returns
 * rows from another organization.
 */

export type UserRecord = {
  id: string;
  email: string;
  name: string;
  image: string | null;
  platformRole: PlatformRole;
  active: boolean;
  createdAt: Date;
  onboardedAt: Date | null;
  /** No longer saved (it was only used to skip a sender's own views and clicks). Old values may remain. */
  lastIp: string | null;
  lastIpAt: Date | null;
  seenGuides: string[];
  notifyPrefs: NotifyPrefs;
};

export type UserSettings = {
  followUpAuto: boolean;
  followUpDays: number;
  followUpIf: "always" | "not_opened";
  dailyGoal: number;
};

export interface UserRepository {
  findById(id: string): Promise<UserRecord | null>;
  findByEmail(email: string): Promise<UserRecord | null>;
  /** True when someone other than `exceptId` already signs in with this email. */
  emailTaken(email: string, exceptId?: string): Promise<boolean>;
  updateProfile(id: string, patch: { name?: string; email?: string; image?: string | null }): Promise<boolean>;
  setActive(id: string, active: boolean): Promise<void>;
  getSettings(id: string): Promise<UserSettings>;
  updateSettings(id: string, patch: Partial<UserSettings>): Promise<void>;
  markOnboarded(id: string): Promise<void>;
  markGuideSeen(id: string, key: string): Promise<void>;
  resetGuides(id: string): Promise<void>;
  setNotifyPrefs(id: string, prefs: NotifyPrefs): Promise<void>;
  /** The email + password sign-in hash, or null when the person has no password yet. */
  credentialHash(id: string): Promise<string | null>;
  /** Sets (or creates) the email + password sign-in hash. */
  setCredentialHash(id: string, hash: string): Promise<void>;
  /** Whether the person has an email + password sign-in already (the invite page asks: sign in or sign up). */
  hasPassword(email: string): Promise<boolean>;
}

/** Platform console and bootstrap storage for people. Kept apart so ordinary features never see these methods. */
export interface PlatformUserRepository {
  /** Platform console: everyone, newest first, with how many organizations they are in. */
  listAll(opts: { search?: string; limit: number; offset: number }): Promise<{ rows: (UserRecord & { orgCount: number; banned: boolean })[]; total: number }>;
  /** Removes the person for good (their emails in every organization go too). */
  deleteForever(id: string): Promise<void>;
  /** The platform super admin from the env file: switched on, onboarded, verified. */
  makeSuperAdmin(id: string): Promise<void>;
  /** Signs the person out everywhere (removes every session they have). */
  revokeSessions(id: string): Promise<void>;
  /** Platform console: blocks (or lets back) a person from signing in at all. */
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
  timezone: string;
  suspendedAt: Date | null;
};

export type OrganizationSummary = OrganizationRecord & { memberCount: number; emailCount: number; leadCount: number; ownerEmail: string | null };

export interface OrganizationRepository {
  /** A new organization with `ownerId` as its owner (one transaction). */
  create(input: { name: string; slug: string; timezone?: string; ownerId: string }): Promise<OrganizationRecord>;
  findById(id: string): Promise<OrganizationRecord | null>;
  findBySlug(slug: string): Promise<OrganizationRecord | null>;
  slugTaken(slug: string): Promise<boolean>;
  update(id: string, patch: Partial<Pick<OrganizationRecord, "name" | "slug" | "logo" | "slackWebhookUrl" | "timezone">>): Promise<void>;
  setSuspended(id: string, suspended: boolean): Promise<void>;
  delete(id: string): Promise<void>;
  /** Organizations that have a Slack link set (the morning reminder job). */
  listWithSlack(): Promise<OrganizationRecord[]>;
  /** Platform console: every organization with its size. */
  listAll(opts: { search?: string; limit: number; offset: number }): Promise<{ rows: OrganizationSummary[]; total: number }>;
  /** Platform console: how big the whole platform is. `emails` counts sent emails; `leadsContacted` leads that were emailed. */
  platformTotals(): Promise<{ organizations: number; users: number; emails: number; leads: number; leadsContacted: number }>;
}

export type MemberRecord = {
  memberId: string;
  userId: string;
  orgId: string;
  name: string;
  email: string;
  role: OrgRole;
  /** Can use this organization: their account is on and they are not paused here. */
  active: boolean;
  /** Paused in this organization by its owner/admin. */
  paused: boolean;
  joinedAt: Date;
};

/** One organization a person belongs to (the organization switcher, choosing the open organization). */
export type MembershipRecord = {
  orgId: string;
  name: string;
  slug: string;
  role: OrgRole;
  /** The platform admin paused the whole organization. */
  suspended: boolean;
  /** This person is paused in this organization. */
  paused: boolean;
  joinedAt: Date;
};

export interface MemberRepository {
  /** Everyone in the organization (active and paused), owners first, then by name. */
  list(orgId: string): Promise<MemberRecord[]>;
  /** Only people who can currently use the app: the team for leaderboards, goals and lists. */
  listActive(orgId: string): Promise<MemberRecord[]>;
  find(orgId: string, userId: string): Promise<MemberRecord | null>;
  setRole(orgId: string, userId: string, role: OrgRole): Promise<void>;
  remove(orgId: string, userId: string): Promise<void>;
  countOwners(orgId: string): Promise<number>;
  /** Pause or turn back on one person in one organization (their other organizations are not affected). */
  setPaused(orgId: string, userId: string, paused: boolean): Promise<void>;
  /** Every organization this person belongs to, oldest membership first. */
  listForUser(userId: string): Promise<MembershipRecord[]>;
  /** This person's own Slack link in this organization (their personal morning message), or null. */
  getSlackLink(orgId: string, userId: string): Promise<string | null>;
  setSlackLink(orgId: string, userId: string, url: string | null): Promise<void>;
  /** Active people of this organization who have a personal Slack link. */
  listSlackLinks(orgId: string): Promise<{ userId: string; name: string; url: string }[]>;
  /** Organizations where anyone has a personal Slack link (the daily job). */
  orgIdsWithSlackLinks(): Promise<string[]>;
}

export type AuditEntry = {
  id: number;
  orgId: string | null;
  /** The organization's name (null for platform entries or a deleted organization). */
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
};

/** An invitation as the invite page shows it: with the organization's name and who sent it. */
export type InvitationDetail = InvitationRecord & {
  orgName: string;
  orgSlug: string;
  orgSuspended: boolean;
  inviterEmail: string | null;
};

/**
 * Invitations to join an organization (Better Auth's invitation table: the id is the invite link).
 * Accepting goes through Better Auth (`organization.acceptInvitation`), which reads the same rows.
 */
export interface InvitationRepository {
  create(input: { orgId: string; email: string; role: OrgRole; inviterId: string; expiresAt: Date }): Promise<InvitationRecord>;
  /** Waiting to be used (pending, not yet expired first), newest first. Expired ones are included so they can be renewed. */
  listPending(orgId: string): Promise<InvitationRecord[]>;
  findInOrg(orgId: string, id: string): Promise<InvitationRecord | null>;
  /** Any invitation by its id (the invite page): no organization yet, the id is the secret. */
  findDetail(id: string): Promise<InvitationDetail | null>;
  setStatus(orgId: string, id: string, status: InvitationStatus): Promise<void>;
  /** Cancels every pending invitation for this email in the organization (before making a new link). */
  cancelPendingFor(orgId: string, email: string): Promise<void>;
}

export interface AuditRepository {
  record(entry: { orgId: string | null; actorId: string | null; action: string; targetType?: string; targetId?: string; meta?: Record<string, unknown> }): Promise<void>;
  /** Newest first. orgId null = the whole platform. */
  list(orgId: string | null, opts: { limit: number; offset?: number }): Promise<AuditEntry[]>;
}
