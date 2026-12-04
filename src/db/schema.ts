import { sql } from "drizzle-orm";
import {
  bigserial,
  bigint,
  boolean,
  check,
  date,
  foreignKey,
  index,
  integer,
  jsonb,
  pgTable,
  serial,
  text,
  timestamp,
  unique,
  uniqueIndex,
} from "drizzle-orm/pg-core";

import {
  EVENT_KINDS,
  FOLLOW_UP_RULES,
  INTERACTION_CHANNELS,
  LEAD_STAGES,
  PLATFORM_ROLES,
  SHARE_KINDS,
  STATUSES,
  type NotifyPrefs,
} from "@/domain/types";

// The shared vocabulary lives in src/domain/types.ts; re-exported so older imports keep working.
export * from "@/domain/types";

// Every time is saved as "timestamp with time zone": Postgres keeps it as an exact moment in UTC.
// Each person's browser turns it into their own local time (components/When.tsx).
const ts = (name: string) => timestamp(name, { withTimezone: true, mode: "date" });
const list = (values: readonly string[]) => sql.raw(values.map((v) => `'${v}'`).join(","));

/* ------------------------------------------------------------------ */
/* People and sign-in (the tables Better Auth reads and writes)        */
/* ------------------------------------------------------------------ */

export const users = pgTable(
  "users",
  {
    id: text("id").primaryKey(),
    email: text("email").notNull().unique(),
    name: text("name").notNull(),
    emailVerified: boolean("email_verified").notNull().default(false),
    image: text("image"),
    createdAt: ts("created_at").notNull().defaultNow(),
    updatedAt: ts("updated_at").notNull().defaultNow(),
    // Platform role (Better Auth admin plugin).
    role: text("role", { enum: PLATFORM_ROLES }).notNull().default("user"),
    banned: boolean("banned").default(false),
    banReason: text("ban_reason"),
    banExpires: ts("ban_expires"),
    // Paused by their organization's admin. A paused person can't sign in.
    active: boolean("active").notNull().default(true),
    // The sender's internet address, so their own clicks on their links are not counted.
    lastIp: text("last_ip"),
    lastIpAt: ts("last_ip_at"),
    // Set once the person has finished the first-time setup. Null means "show it".
    onboardedAt: ts("onboarded_at"),
    followUpAuto: boolean("follow_up_auto").notNull().default(true),
    followUpDays: integer("follow_up_days").notNull().default(3),
    followUpIf: text("follow_up_if", { enum: FOLLOW_UP_RULES }).notNull().default("not_opened"),
    dailyGoal: integer("daily_goal").notNull().default(3),
    // Guided tours this person has already seen (keys from src/lib/tours/keys.ts).
    seenGuides: text("seen_guides").array().notNull().default(sql`'{}'::text[]`),
    notifyPrefs: jsonb("notify_prefs").$type<NotifyPrefs>().notNull().default(sql`'{}'::jsonb`),
  },
  (t) => [
    check("users_role_check", sql`${t.role} in (${list(PLATFORM_ROLES)})`),
    check("users_follow_up_days_check", sql`${t.followUpDays} between 1 and 30`),
    check("users_follow_up_if_check", sql`${t.followUpIf} in (${list(FOLLOW_UP_RULES)})`),
    check("users_daily_goal_check", sql`${t.dailyGoal} between 1 and 20`),
  ],
);

export const authSessions = pgTable(
  "auth_sessions",
  {
    id: text("id").primaryKey(),
    token: text("token").notNull().unique(),
    userId: text("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    expiresAt: ts("expires_at").notNull(),
    ipAddress: text("ip_address"),
    userAgent: text("user_agent"),
    createdAt: ts("created_at").notNull().defaultNow(),
    updatedAt: ts("updated_at").notNull().defaultNow(),
    activeOrganizationId: text("active_organization_id"),
    impersonatedBy: text("impersonated_by"),
  },
  (t) => [index("auth_sessions_user_idx").on(t.userId)],
);

export const authAccounts = pgTable(
  "auth_accounts",
  {
    id: text("id").primaryKey(),
    accountId: text("account_id").notNull(),
    providerId: text("provider_id").notNull(),
    userId: text("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    accessToken: text("access_token"),
    refreshToken: text("refresh_token"),
    idToken: text("id_token"),
    accessTokenExpiresAt: ts("access_token_expires_at"),
    refreshTokenExpiresAt: ts("refresh_token_expires_at"),
    scope: text("scope"),
    // Password hash (bcrypt) for email + password sign-in.
    password: text("password"),
    createdAt: ts("created_at").notNull().defaultNow(),
    updatedAt: ts("updated_at").notNull().defaultNow(),
  },
  (t) => [index("auth_accounts_user_idx").on(t.userId)],
);

export const authVerifications = pgTable(
  "auth_verifications",
  {
    id: text("id").primaryKey(),
    identifier: text("identifier").notNull(),
    value: text("value").notNull(),
    expiresAt: ts("expires_at").notNull(),
    createdAt: ts("created_at").notNull().defaultNow(),
    updatedAt: ts("updated_at").notNull().defaultNow(),
  },
  (t) => [index("auth_verifications_identifier_idx").on(t.identifier)],
);

/* ------------------------------------------------------------------ */
/* Organizations (tenants)                                             */
/* ------------------------------------------------------------------ */

export const organizations = pgTable("organizations", {
  id: text("id").primaryKey(),
  name: text("name").notNull(),
  slug: text("slug").notNull().unique(),
  logo: text("logo"),
  metadata: text("metadata"),
  createdAt: ts("created_at").notNull().defaultNow(),
  // Per-organization settings.
  slackWebhookUrl: text("slack_webhook_url"),
  // Weekly targets everyone starts with; a person's own numbers (on members) replace them.
  goalActivities: integer("goal_activities"),
  goalMeetings: integer("goal_meetings"),
  timezone: text("timezone").notNull().default("Asia/Kolkata"),
  // A paused organization can't be used by its members (set by the platform super admin).
  suspendedAt: ts("suspended_at"),
});

export const members = pgTable(
  "members",
  {
    id: text("id").primaryKey(),
    organizationId: text("organization_id")
      .notNull()
      .references(() => organizations.id, { onDelete: "cascade" }),
    userId: text("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    role: text("role").notNull().default("member"),
    createdAt: ts("created_at").notNull().defaultNow(),
    // Paused in THIS organization by its owner/admin (they can still use their other organizations).
    pausedAt: ts("paused_at"),
    // This person's own Slack link in this organization (their personal morning message). Only they set it.
    slackWebhookUrl: text("slack_webhook_url"),
    goalActivities: integer("goal_activities"),
    goalMeetings: integer("goal_meetings"),
  },
  (t) => [unique("members_org_user_key").on(t.organizationId, t.userId), index("members_user_idx").on(t.userId)],
);

export const invitations = pgTable(
  "invitations",
  {
    id: text("id").primaryKey(),
    organizationId: text("organization_id")
      .notNull()
      .references(() => organizations.id, { onDelete: "cascade" }),
    email: text("email").notNull(),
    role: text("role").notNull().default("member"),
    status: text("status").notNull().default("pending"),
    teamId: text("team_id"),
    inviterId: text("inviter_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    expiresAt: ts("expires_at").notNull(),
    createdAt: ts("created_at").notNull().defaultNow(),
  },
  (t) => [index("invitations_org_idx").on(t.organizationId, t.status), index("invitations_email_idx").on(sql`lower(${t.email})`)],
);

/* ------------------------------------------------------------------ */
/* Tracked emails                                                      */
/* ------------------------------------------------------------------ */

export const emails = pgTable(
  "emails",
  {
    id: text("id").primaryKey(),
    orgId: text("org_id")
      .notNull()
      .references(() => organizations.id, { onDelete: "cascade" }),
    ownerId: text("owner_id")
      .notNull()
      .references(() => users.id),
    token: text("token").notNull().unique(),
    recipientEmail: text("recipient_email").notNull(),
    recipientName: text("recipient_name"),
    label: text("label"),
    status: text("status", { enum: STATUSES }).notNull().default("draft"),
    createdAt: ts("created_at").notNull().defaultNow(),
    sentAt: ts("sent_at"),
    firstOpenAt: ts("first_open_at"),
    lastOpenAt: ts("last_open_at"),
    openCount: integer("open_count").notNull().default(0),
    maybeCount: integer("maybe_count").notNull().default(0),
    clickCount: integer("click_count").notNull().default(0),
    shareToken: text("share_token"),
    // Private notes the sender keeps about this email (markdown). Never shown on a shared link.
    notes: text("notes"),
    // Follow-ups. thread_id is the first email of a chain (null = this one is the first); step is its place in the chain.
    threadId: text("thread_id"),
    step: integer("step").notNull().default(1),
    followUpAt: ts("follow_up_at"),
    followUpIf: text("follow_up_if", { enum: FOLLOW_UP_RULES }),
    followUpDoneAt: ts("follow_up_done_at"),
    // When the sender said the person replied (set by hand; the app never reads Gmail). A reply ends the reminders.
    repliedAt: ts("replied_at"),
  },
  (t) => [
    check("emails_status_check", sql`${t.status} in (${list(STATUSES)})`),
    index("emails_owner_recent_idx").on(t.ownerId, sql`coalesce(${t.sentAt}, ${t.createdAt}) desc`),
    index("emails_owner_status_idx").on(t.ownerId, t.status),
    index("emails_org_recent_idx").on(t.orgId, sql`coalesce(${t.sentAt}, ${t.createdAt}) desc`),
    uniqueIndex("emails_share_idx").on(t.shareToken).where(sql`${t.shareToken} is not null`),
    foreignKey({ columns: [t.threadId], foreignColumns: [t.id], name: "emails_thread_id_emails_id_fk" }).onDelete("set null"),
    check("emails_follow_up_if_check", sql`${t.followUpIf} in (${list(FOLLOW_UP_RULES)})`),
    index("emails_follow_up_idx").on(t.ownerId, t.followUpAt).where(sql`${t.followUpAt} is not null and ${t.followUpDoneAt} is null`),
    index("emails_thread_idx").on(t.threadId),
  ],
);

export const links = pgTable(
  "links",
  {
    id: serial("id").primaryKey(),
    emailId: text("email_id")
      .notNull()
      .references(() => emails.id, { onDelete: "cascade" }),
    position: integer("position").notNull(),
    url: text("url").notNull(),
  },
  (t) => [unique("links_email_id_position_key").on(t.emailId, t.position)],
);

export const openEvents = pgTable(
  "open_events",
  {
    id: bigserial("id", { mode: "number" }).primaryKey(),
    emailId: text("email_id")
      .notNull()
      .references(() => emails.id, { onDelete: "cascade" }),
    at: ts("at").notNull().defaultNow(),
    userAgent: text("user_agent"),
    kind: text("kind", { enum: EVENT_KINDS }).notNull(),
    reason: text("reason"),
  },
  (t) => [
    check("open_events_kind_check", sql`${t.kind} in (${list(EVENT_KINDS)})`),
    index("open_events_email_kind_idx").on(t.emailId, t.kind, t.at),
  ],
);

export const clickEvents = pgTable(
  "click_events",
  {
    id: bigserial("id", { mode: "number" }).primaryKey(),
    emailId: text("email_id")
      .notNull()
      .references(() => emails.id, { onDelete: "cascade" }),
    linkId: integer("link_id").references(() => links.id, { onDelete: "set null" }),
    at: ts("at").notNull().defaultNow(),
    userAgent: text("user_agent"),
    kind: text("kind", { enum: EVENT_KINDS }).notNull(),
    reason: text("reason"),
  },
  (t) => [
    check("click_events_kind_check", sql`${t.kind} in (${list(EVENT_KINDS)})`),
    index("click_events_email_kind_idx").on(t.emailId, t.kind, t.at),
    index("click_events_link_idx").on(t.linkId, t.kind),
  ],
);

/**
 * Each organization's shared list of people to email. One person at a time can "hold" a lead
 * (they made a tracked email for it), and it becomes "contacted" once that email is marked as sent.
 */
export const leads = pgTable(
  "leads",
  {
    id: text("id").primaryKey(),
    orgId: text("org_id")
      .notNull()
      .references(() => organizations.id, { onDelete: "cascade" }),
    email: text("email").notNull(),
    name: text("name"),
    company: text("company"),
    title: text("title"),
    phone: text("phone"),
    website: text("website"),
    city: text("city"),
    country: text("country"),
    industry: text("industry"),
    source: text("source"),
    tags: text("tags"),
    notes: text("notes"),
    addedBy: text("added_by").references(() => users.id, { onDelete: "set null" }),
    createdAt: ts("created_at").notNull().defaultNow(),
    heldBy: text("held_by").references(() => users.id, { onDelete: "set null" }),
    heldAt: ts("held_at"),
    emailId: text("email_id").references(() => emails.id, { onDelete: "set null" }),
    contactedAt: ts("contacted_at"),
    // Where the lead stands after the first email (replied, interested, meeting, won, lost). Null until set.
    stage: text("stage", { enum: LEAD_STAGES }),
    stageAt: ts("stage_at"),
    // What the deal is worth (whole currency units) and when it is expected to close.
    dealValue: integer("deal_value"),
    closeOn: date("close_on", { mode: "string" }),
  },
  (t) => [
    check("leads_deal_value_check", sql`${t.dealValue} is null or ${t.dealValue} >= 0`),
    check("leads_stage_check", sql`${t.stage} is null or ${t.stage} in (${list(LEAD_STAGES)})`),
    // The same address can't be in one organization's list twice, whatever its capital letters.
    uniqueIndex("leads_org_email_key").on(t.orgId, sql`lower(${t.email})`),
    check("leads_contacted_needs_hold", sql`${t.contactedAt} is null or ${t.heldAt} is not null`),
    index("leads_state_idx").on(t.orgId, t.contactedAt, t.heldAt),
    index("leads_recent_idx").on(t.orgId, sql`${t.createdAt} desc`),
    index("leads_email_id_idx").on(t.emailId),
  ],
);

/**
 * Everything else that happens with a lead besides logged emails: a LinkedIn message, a call, WhatsApp, a meeting,
 * an informal chat. Written by hand; it also keeps a lead from counting as "gone quiet".
 */
export const leadInteractions = pgTable(
  "lead_interactions",
  {
    id: text("id").primaryKey(),
    orgId: text("org_id").notNull().references(() => organizations.id, { onDelete: "cascade" }),
    leadId: text("lead_id").notNull().references(() => leads.id, { onDelete: "cascade" }),
    userId: text("user_id").references(() => users.id, { onDelete: "set null" }),
    channel: text("channel", { enum: INTERACTION_CHANNELS }).notNull(),
    note: text("note").notNull().default(""),
    happenedAt: ts("happened_at").notNull().defaultNow(),
    createdAt: ts("created_at").notNull().defaultNow(),
    // "Remind me to follow up on this": the day (start of day), and when it was finished.
    remindAt: ts("remind_at"),
    reminderDoneAt: ts("reminder_done_at"),
  },
  (t) => [
    check("lead_interactions_channel_check", sql`${t.channel} in (${list(INTERACTION_CHANNELS)})`),
    index("lead_interactions_lead_idx").on(t.orgId, t.leadId, sql`${t.happenedAt} desc`),
    index("lead_interactions_remind_idx").on(t.userId, t.remindAt).where(sql`${t.remindAt} is not null and ${t.reminderDoneAt} is null`),
  ],
);

/**
 * A campaign: a push over a stretch of days with targets for kinds of activity (50 emails, 30 LinkedIn messages,
 * 5 meetings). Progress is counted from the emails sent and touchpoints logged in that stretch, optionally only on
 * leads with one tag.
 */
export const campaigns = pgTable(
  "campaigns",
  {
    id: text("id").primaryKey(),
    orgId: text("org_id").notNull().references(() => organizations.id, { onDelete: "cascade" }),
    name: text("name").notNull(),
    tag: text("tag"),
    startsOn: date("starts_on", { mode: "string" }).notNull(),
    endsOn: date("ends_on", { mode: "string" }).notNull(),
    createdBy: text("created_by").references(() => users.id, { onDelete: "set null" }),
    createdAt: ts("created_at").notNull().defaultNow(),
    archivedAt: ts("archived_at"),
  },
  (t) => [index("campaigns_org_idx").on(t.orgId, sql`${t.startsOn} desc`)],
);

export const campaignTargets = pgTable(
  "campaign_targets",
  {
    id: text("id").primaryKey(),
    campaignId: text("campaign_id").notNull().references(() => campaigns.id, { onDelete: "cascade" }),
    // "email" or one of the touchpoint channels.
    kind: text("kind").notNull(),
    target: integer("target").notNull(),
  },
  (t) => [
    unique("campaign_targets_kind_key").on(t.campaignId, t.kind),
    check("campaign_targets_target_check", sql`${t.target} > 0`),
  ],
);

/**
 * Saved email wording the whole organization can use. `subject` and `body` may hold merge fields such as
 * {{first_name}} or {{company}} (see src/lib/templates.ts). Nothing is sent from here.
 */
export const emailTemplates = pgTable(
  "email_templates",
  {
    id: text("id").primaryKey(),
    orgId: text("org_id")
      .notNull()
      .references(() => organizations.id, { onDelete: "cascade" }),
    name: text("name").notNull(),
    subject: text("subject").notNull().default(""),
    body: text("body").notNull().default(""),
    createdBy: text("created_by").references(() => users.id, { onDelete: "set null" }),
    createdAt: ts("created_at").notNull().defaultNow(),
    updatedAt: ts("updated_at").notNull().defaultNow(),
  },
  (t) => [index("email_templates_org_idx").on(t.orgId, t.name)],
);

/* ------------------------------------------------------------------ */
/* Notifications, sharing, activity log                                */
/* ------------------------------------------------------------------ */

export const notifications = pgTable(
  "notifications",
  {
    id: text("id").primaryKey(),
    orgId: text("org_id").references(() => organizations.id, { onDelete: "cascade" }),
    userId: text("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    // e.g. "open", "click", "follow_up", "lead", "team", "share", "system"
    kind: text("kind").notNull(),
    title: text("title").notNull(),
    body: text("body"),
    href: text("href"),
    readAt: ts("read_at"),
    createdAt: ts("created_at").notNull().defaultNow(),
  },
  (t) => [
    index("notifications_user_recent_idx").on(t.userId, sql`${t.createdAt} desc`),
    index("notifications_unread_idx").on(t.userId).where(sql`${t.readAt} is null`),
  ],
);

/**
 * A share: either a public read-only link (token) or a share with one teammate (recipientUserId).
 * kind says what is shared; targetId is that thing's id (email id, lead id, or null for org-wide reports).
 */
export const shares = pgTable(
  "shares",
  {
    id: text("id").primaryKey(),
    orgId: text("org_id")
      .notNull()
      .references(() => organizations.id, { onDelete: "cascade" }),
    createdBy: text("created_by")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    kind: text("kind", { enum: SHARE_KINDS }).notNull(),
    targetId: text("target_id"),
    token: text("token").unique(),
    recipientUserId: text("recipient_user_id").references(() => users.id, { onDelete: "cascade" }),
    message: text("message"),
    expiresAt: ts("expires_at"),
    revokedAt: ts("revoked_at"),
    views: integer("views").notNull().default(0),
    lastViewedAt: ts("last_viewed_at"),
    createdAt: ts("created_at").notNull().defaultNow(),
  },
  (t) => [
    check("shares_kind_check", sql`${t.kind} in (${list(SHARE_KINDS)})`),
    index("shares_org_idx").on(t.orgId, sql`${t.createdAt} desc`),
    index("shares_recipient_idx").on(t.recipientUserId),
    index("shares_target_idx").on(t.kind, t.targetId),
  ],
);

export const auditLogs = pgTable(
  "audit_logs",
  {
    id: bigserial("id", { mode: "number" }).primaryKey(),
    orgId: text("org_id").references(() => organizations.id, { onDelete: "cascade" }),
    actorId: text("actor_id").references(() => users.id, { onDelete: "set null" }),
    action: text("action").notNull(),
    targetType: text("target_type"),
    targetId: text("target_id"),
    meta: jsonb("meta").$type<Record<string, unknown>>(),
    createdAt: ts("created_at").notNull().defaultNow(),
  },
  (t) => [index("audit_logs_org_recent_idx").on(t.orgId, sql`${t.createdAt} desc`)],
);

/* ------------------------------------------------------------------ */
/* Payments (provider-neutral records; Dodo Payments fills them)       */
/* ------------------------------------------------------------------ */

export const payCustomers = pgTable(
  "pay_customers",
  {
    id: text("id").primaryKey(), // the provider's customer id
    orgId: text("org_id").notNull().references(() => organizations.id, { onDelete: "cascade" }),
    provider: text("provider").notNull(),
    email: text("email").notNull(),
    name: text("name"),
    createdAt: ts("created_at").notNull().defaultNow(),
  },
  (t) => [index("pay_customers_org_idx").on(t.orgId)],
);

export const payPayments = pgTable(
  "pay_payments",
  {
    id: text("id").primaryKey(), // the provider's payment id
    orgId: text("org_id").notNull().references(() => organizations.id, { onDelete: "cascade" }),
    provider: text("provider").notNull(),
    customerId: text("customer_id"),
    amountMinor: bigint("amount_minor", { mode: "number" }).notNull(),
    refundedMinor: bigint("refunded_minor", { mode: "number" }).notNull().default(0),
    currency: text("currency").notNull(),
    status: text("status").notNull(),
    description: text("description"),
    actionUrl: text("action_url"),
    metadata: jsonb("metadata").$type<Record<string, string>>().notNull().default({}),
    createdAt: ts("created_at").notNull().defaultNow(),
  },
  (t) => [index("pay_payments_org_idx").on(t.orgId, sql`${t.createdAt} desc`)],
);

export const payRefunds = pgTable(
  "pay_refunds",
  {
    id: text("id").primaryKey(),
    orgId: text("org_id").notNull().references(() => organizations.id, { onDelete: "cascade" }),
    paymentId: text("payment_id").notNull(),
    amountMinor: bigint("amount_minor", { mode: "number" }).notNull(),
    currency: text("currency").notNull(),
    status: text("status").notNull(),
    reason: text("reason"),
    createdAt: ts("created_at").notNull().defaultNow(),
  },
  (t) => [index("pay_refunds_payment_idx").on(t.orgId, t.paymentId)],
);

export const paySubscriptions = pgTable(
  "pay_subscriptions",
  {
    id: text("id").primaryKey(),
    orgId: text("org_id").notNull().references(() => organizations.id, { onDelete: "cascade" }),
    provider: text("provider").notNull(),
    customerId: text("customer_id").notNull(),
    planId: text("plan_id").notNull(),
    status: text("status").notNull(),
    currentPeriodEnd: ts("current_period_end"),
    cancelAtPeriodEnd: boolean("cancel_at_period_end").notNull().default(false),
    updatedAt: ts("updated_at").notNull().defaultNow(),
  },
  (t) => [index("pay_subscriptions_org_idx").on(t.orgId)],
);

/** Webhook events already acted on, so a provider that sends one twice only changes things once. */
export const payWebhookEvents = pgTable("pay_webhook_events", {
  eventId: text("event_id").primaryKey(),
  provider: text("provider").notNull(),
  processedAt: ts("processed_at").notNull().defaultNow(),
});
