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
  primaryKey,
  serial,
  text,
  timestamp,
  unique,
  uniqueIndex,
} from "drizzle-orm/pg-core";

import {
  FOLLOW_UP_RULES,
  INTERACTION_CHANNELS,
  LEAD_STAGES,
  PLATFORM_ROLES,
  SHARE_KINDS,
  STATUSES,
  type NotifyPrefs,
} from "@/domain/types";
import type { TemplateType } from "@/lib/templates";

export * from "@/domain/types";

const ts = (name: string) => timestamp(name, { withTimezone: true, mode: "date" });
const list = (values: readonly string[]) => sql.raw(values.map((v) => `'${v}'`).join(","));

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
    role: text("role", { enum: PLATFORM_ROLES }).notNull().default("user"),
    banned: boolean("banned").default(false),
    banReason: text("ban_reason"),
    banExpires: ts("ban_expires"),
    active: boolean("active").notNull().default(true),
    onboardedAt: ts("onboarded_at"),
    followUpAuto: boolean("follow_up_auto").notNull().default(true),
    followUpDays: integer("follow_up_days").notNull().default(3),
    followUpIf: text("follow_up_if", { enum: FOLLOW_UP_RULES }).notNull().default("always"),
    dailyGoal: integer("daily_goal").notNull().default(3),
    seenGuides: text("seen_guides").array().notNull().default(sql`'{}'::text[]`),
    notifyPrefs: jsonb("notify_prefs").$type<NotifyPrefs>().notNull().default(sql`'{}'::jsonb`),
    // When this person agreed to the Terms and Privacy Policy, and which version.
    termsAcceptedAt: ts("terms_accepted_at"),
    termsVersion: text("terms_version"),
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

export const organizations = pgTable("organizations", {
  id: text("id").primaryKey(),
  name: text("name").notNull(),
  slug: text("slug").notNull().unique(),
  logo: text("logo"),
  metadata: text("metadata"),
  createdAt: ts("created_at").notNull().defaultNow(),
  slackWebhookUrl: text("slack_webhook_url"),
  goalActivities: integer("goal_activities"),
  goalMeetings: integer("goal_meetings"),
  timezone: text("timezone").notNull().default("Asia/Kolkata"),
  lastWeeklySummaryWeek: text("last_weekly_summary_week"),
  lastMorningPostOn: text("last_morning_post_on"),
  suspendedAt: ts("suspended_at"),
  // The free trial of the top plan. New organizations (and existing ones on the day plans launched) get 7 days.
  trialEndsAt: ts("trial_ends_at").default(sql`now() + interval '7 days'`),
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
    pausedAt: ts("paused_at"),
    slackWebhookUrl: text("slack_webhook_url"),
    goalActivities: integer("goal_activities"),
    goalMeetings: integer("goal_meetings"),
    lastPersonalSlackOn: text("last_personal_slack_on"),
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
    inviterId: text("inviter_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    expiresAt: ts("expires_at").notNull(),
    // The invite link's token: SHA-256 for lookups, and encrypted so the Team page can show the link again.
    tokenHash: text("token_hash").unique(),
    tokenSealed: text("token_sealed"),
    createdAt: ts("created_at").notNull().defaultNow(),
  },
  (t) => [index("invitations_org_idx").on(t.organizationId, t.status), index("invitations_email_idx").on(sql`lower(${t.email})`)],
);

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
    // SHA-256 of the old link-forwarding token; the raw token is never stored.
    token: text("token").notNull().unique(),
    recipientEmail: text("recipient_email").notNull(),
    recipientName: text("recipient_name"),
    label: text("label"),
    status: text("status", { enum: STATUSES }).notNull().default("draft"),
    createdAt: ts("created_at").notNull().defaultNow(),
    sentAt: ts("sent_at"),
    // Legacy share link: `shareToken` is encrypted, `shareTokenHash` is used for lookups.
    shareToken: text("share_token"),
    shareTokenHash: text("share_token_hash"),
    notes: text("notes"),
    threadId: text("thread_id"),
    step: integer("step").notNull().default(1),
    followUpAt: ts("follow_up_at"),
    followUpIf: text("follow_up_if", { enum: FOLLOW_UP_RULES }),
    followUpDoneAt: ts("follow_up_done_at"),
    repliedAt: ts("replied_at"),
  },
  (t) => [
    check("emails_status_check", sql`${t.status} in (${list(STATUSES)})`),
    index("emails_owner_recent_idx").on(t.ownerId, sql`coalesce(${t.sentAt}, ${t.createdAt}) desc`),
    uniqueIndex("emails_share_idx").on(t.shareToken).where(sql`${t.shareToken} is not null`),
    uniqueIndex("emails_share_hash_idx").on(t.shareTokenHash).where(sql`${t.shareTokenHash} is not null`),
    foreignKey({ columns: [t.threadId], foreignColumns: [t.id], name: "emails_thread_id_emails_id_fk" }).onDelete("set null"),
    check("emails_follow_up_if_check", sql`${t.followUpIf} in (${list(FOLLOW_UP_RULES)})`),
    index("emails_follow_up_idx").on(t.ownerId, t.followUpAt).where(sql`${t.followUpAt} is not null and ${t.followUpDoneAt} is null`),
    index("emails_thread_idx").on(t.threadId),
    index("emails_org_recipient_idx").on(t.orgId, sql`lower(${t.recipientEmail})`),
    index("emails_org_sent_idx").on(t.orgId, t.sentAt),
    index("emails_org_replied_idx").on(t.orgId, t.repliedAt).where(sql`${t.repliedAt} is not null`),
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

/** A company that leads work at. One per name (case-insensitive) and per domain, within an organization. */
export const companies = pgTable(
  "companies",
  {
    id: text("id").primaryKey(),
    orgId: text("org_id")
      .notNull()
      .references(() => organizations.id, { onDelete: "cascade" }),
    name: text("name").notNull(),
    /** Bare lowercase host, e.g. "acme.com" (no scheme, "www." or path). */
    domain: text("domain"),
    website: text("website"),
    industry: text("industry"),
    size: text("size"),
    phone: text("phone"),
    linkedin: text("linkedin"),
    city: text("city"),
    country: text("country"),
    notes: text("notes"),
    createdBy: text("created_by").references(() => users.id, { onDelete: "set null" }),
    createdAt: ts("created_at").notNull().defaultNow(),
    updatedAt: ts("updated_at").notNull().defaultNow(),
  },
  (t) => [
    check("companies_name_check", sql`length(trim(${t.name})) > 0`),
    check("companies_domain_check", sql`${t.domain} is null or ${t.domain} = lower(${t.domain})`),
    uniqueIndex("companies_org_name_key").on(t.orgId, sql`lower(${t.name})`),
    uniqueIndex("companies_org_domain_key").on(t.orgId, t.domain).where(sql`${t.domain} is not null`),
  ],
);

export const leads = pgTable(
  "leads",
  {
    id: text("id").primaryKey(),
    orgId: text("org_id")
      .notNull()
      .references(() => organizations.id, { onDelete: "cascade" }),
    email: text("email").notNull(),
    name: text("name"),
    /** Free-text company name as typed or imported. companyId links it to a companies row. */
    company: text("company"),
    companyId: text("company_id").references(() => companies.id, { onDelete: "set null" }),
    title: text("title"),
    phone: text("phone"),
    website: text("website"),
    /** The person's LinkedIn profile URL. */
    linkedin: text("linkedin"),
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
    stage: text("stage", { enum: LEAD_STAGES }),
    stageAt: ts("stage_at"),
    dealValue: integer("deal_value"),
    closeOn: date("close_on", { mode: "string" }),
    /** Set when a user verifies the lead by hand: outreach then skips the profile rules for it. */
    verifiedAt: ts("verified_at"),
    verifiedBy: text("verified_by").references(() => users.id, { onDelete: "set null" }),
  },
  (t) => [
    check("leads_deal_value_check", sql`${t.dealValue} is null or ${t.dealValue} >= 0`),
    check("leads_stage_check", sql`${t.stage} is null or ${t.stage} in (${list(LEAD_STAGES)})`),
    uniqueIndex("leads_org_email_key").on(t.orgId, sql`lower(${t.email})`),
    check("leads_contacted_needs_hold", sql`${t.contactedAt} is null or ${t.heldAt} is not null`),
    index("leads_state_idx").on(t.orgId, t.contactedAt, t.heldAt),
    index("leads_recent_idx").on(t.orgId, sql`${t.createdAt} desc`),
    index("leads_email_id_idx").on(t.emailId),
    index("leads_org_stage_idx").on(t.orgId, t.stage, t.stageAt).where(sql`${t.stageAt} is not null`),
    index("leads_company_idx").on(t.orgId, t.companyId).where(sql`${t.companyId} is not null`),
  ],
);

export const leadStageEvents = pgTable(
  "lead_stage_events",
  {
    id: bigserial("id", { mode: "number" }).primaryKey(),
    orgId: text("org_id").notNull().references(() => organizations.id, { onDelete: "cascade" }),
    leadId: text("lead_id").notNull().references(() => leads.id, { onDelete: "cascade" }),
    userId: text("user_id").references(() => users.id, { onDelete: "set null" }),
    fromStage: text("from_stage"),
    toStage: text("to_stage"),
    at: ts("at").notNull().defaultNow(),
  },
  (t) => [
    index("lead_stage_events_org_time_idx").on(t.orgId, t.at),
    index("lead_stage_events_lead_idx").on(t.leadId, t.at),
  ],
);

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
    remindAt: ts("remind_at"),
    reminderDoneAt: ts("reminder_done_at"),
    requestId: text("request_id"),
  },
  (t) => [
    check("lead_interactions_channel_check", sql`${t.channel} in (${list(INTERACTION_CHANNELS)})`),
    index("lead_interactions_lead_idx").on(t.orgId, t.leadId, sql`${t.happenedAt} desc`),
    index("lead_interactions_org_time_idx").on(t.orgId, sql`${t.happenedAt} desc`),
    index("lead_interactions_org_user_idx").on(t.orgId, t.userId, t.happenedAt),
    uniqueIndex("lead_interactions_request_key").on(t.orgId, t.requestId).where(sql`${t.requestId} is not null`),
    index("lead_interactions_remind_idx").on(t.userId, t.remindAt).where(sql`${t.remindAt} is not null and ${t.reminderDoneAt} is null`),
  ],
);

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
    kind: text("kind").notNull(),
    target: integer("target").notNull(),
  },
  (t) => [
    unique("campaign_targets_kind_key").on(t.campaignId, t.kind),
    check("campaign_targets_target_check", sql`${t.target} > 0`),
  ],
);

export const campaignMetrics = pgTable(
  "campaign_metrics",
  {
    id: text("id").primaryKey(),
    campaignId: text("campaign_id").notNull().references(() => campaigns.id, { onDelete: "cascade" }),
    name: text("name").notNull(),
    unit: text("unit"),
    baseline: integer("baseline"),
    target: integer("target"),
    position: integer("position").notNull().default(0),
    createdAt: ts("created_at").notNull().defaultNow(),
  },
  (t) => [index("campaign_metrics_campaign_idx").on(t.campaignId)],
);

export const campaignMetricEntries = pgTable(
  "campaign_metric_entries",
  {
    id: text("id").primaryKey(),
    metricId: text("metric_id").notNull().references(() => campaignMetrics.id, { onDelete: "cascade" }),
    day: date("day", { mode: "string" }).notNull(),
    value: integer("value").notNull(),
    recordedBy: text("recorded_by").references(() => users.id, { onDelete: "set null" }),
    recordedAt: ts("recorded_at").notNull().defaultNow(),
  },
  (t) => [unique("campaign_metric_entries_day_key").on(t.metricId, t.day)],
);

export const campaignMemberTargets = pgTable(
  "campaign_member_targets",
  {
    id: text("id").primaryKey(),
    campaignId: text("campaign_id").notNull().references(() => campaigns.id, { onDelete: "cascade" }),
    userId: text("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
    kind: text("kind").notNull(),
    target: integer("target").notNull(),
  },
  (t) => [
    unique("campaign_member_targets_key").on(t.campaignId, t.userId, t.kind),
    check("campaign_member_targets_target_check", sql`${t.target} > 0`),
  ],
);

export const campaignFields = pgTable(
  "campaign_fields",
  {
    id: text("id").primaryKey(),
    campaignId: text("campaign_id").notNull().references(() => campaigns.id, { onDelete: "cascade" }),
    label: text("label").notNull(),
    value: text("value").notNull().default(""),
    position: integer("position").notNull().default(0),
  },
  (t) => [index("campaign_fields_campaign_idx").on(t.campaignId)],
);

export const emailTemplates = pgTable(
  "email_templates",
  {
    id: text("id").primaryKey(),
    orgId: text("org_id")
      .notNull()
      .references(() => organizations.id, { onDelete: "cascade" }),
    name: text("name").notNull(),
    /** One of TEMPLATE_TYPES in lib/templates: initiate, follow-up-1..3, close. */
    type: text("type").$type<TemplateType>().notNull().default("initiate"),
    subject: text("subject").notNull().default(""),
    body: text("body").notNull().default(""),
    createdBy: text("created_by").references(() => users.id, { onDelete: "set null" }),
    createdAt: ts("created_at").notNull().defaultNow(),
    updatedAt: ts("updated_at").notNull().defaultNow(),
  },
  (t) => [index("email_templates_org_idx").on(t.orgId, t.name)],
);

export const notifications = pgTable(
  "notifications",
  {
    id: text("id").primaryKey(),
    orgId: text("org_id").references(() => organizations.id, { onDelete: "cascade" }),
    userId: text("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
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
    // `token` holds the link token encrypted (secret-box); lookups use `tokenHash` (SHA-256).
    token: text("token").unique(),
    tokenHash: text("token_hash").unique(),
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
    // No foreign key on purpose: the audit trail must outlive the organization it describes.
    orgId: text("org_id"),
    actorId: text("actor_id").references(() => users.id, { onDelete: "set null" }),
    action: text("action").notNull(),
    targetType: text("target_type"),
    targetId: text("target_id"),
    meta: jsonb("meta").$type<Record<string, unknown>>(),
    ip: text("ip"),
    userAgent: text("user_agent"),
    createdAt: ts("created_at").notNull().defaultNow(),
  },
  (t) => [index("audit_logs_created_idx").on(t.createdAt), index("audit_logs_org_recent_idx").on(t.orgId, sql`${t.createdAt} desc`)],
);

export const payCustomers = pgTable(
  "pay_customers",
  {
    id: text("id").primaryKey(),
    // No foreign key: billing records are kept for tax and accounting after the organization is deleted.
    orgId: text("org_id").notNull(),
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
    id: text("id").primaryKey(),
    // No foreign key: billing records are kept for tax and accounting after the organization is deleted.
    orgId: text("org_id").notNull(),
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
    providerUpdatedAt: ts("provider_updated_at"),
  },
  (t) => [index("pay_payments_org_idx").on(t.orgId, sql`${t.createdAt} desc`)],
);

export const payRefunds = pgTable(
  "pay_refunds",
  {
    id: text("id").primaryKey(),
    orgId: text("org_id").notNull(),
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
    // No foreign key: billing records are kept for tax and accounting after the organization is deleted.
    orgId: text("org_id").notNull(),
    provider: text("provider").notNull(),
    customerId: text("customer_id").notNull(),
    planId: text("plan_id").notNull(),
    status: text("status").notNull(),
    currentPeriodEnd: ts("current_period_end"),
    cancelAtPeriodEnd: boolean("cancel_at_period_end").notNull().default(false),
    // Users bought on top of the ones the plan includes (the "Extra user" add-on quantity).
    extraUsers: integer("extra_users").notNull().default(0),
    updatedAt: ts("updated_at").notNull().defaultNow(),
    providerUpdatedAt: ts("provider_updated_at"),
  },
  (t) => [index("pay_subscriptions_org_idx").on(t.orgId)],
);

export const payWebhookEvents = pgTable("pay_webhook_events", {
  eventId: text("event_id").primaryKey(),
  provider: text("provider").notNull(),
  processedAt: ts("processed_at").notNull().defaultNow(),
}, (t) => [index("pay_webhook_events_processed_idx").on(t.processedAt)]);

/** Daily/weekly celebration animations: once one has played for a period, it never plays again for it. */
export const CELEBRATIONS_SEEN_KINDS = ["streak", "goals", "medal"] as const;
export type SeenCelebrationKind = (typeof CELEBRATIONS_SEEN_KINDS)[number];

export const celebrationsSeen = pgTable(
  "celebrations_seen",
  {
    userId: text("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
    orgId: text("org_id").notNull().references(() => organizations.id, { onDelete: "cascade" }),
    // streak = today's streak animation, goals = today's achievement (daily goals met), medal = last week's medal.
    kind: text("kind", { enum: CELEBRATIONS_SEEN_KINDS }).notNull(),
    // The day (YYYY-MM-DD, the person's local day) or, for medals, the week's Monday (YYYY-MM-DD).
    period: date("period", { mode: "string" }).notNull(),
    seenAt: ts("seen_at").notNull().defaultNow(),
  },
  (t) => [
    primaryKey({ name: "celebrations_seen_pk", columns: [t.userId, t.orgId, t.kind, t.period] }),
    check("celebrations_seen_kind_check", sql`${t.kind} in (${list(CELEBRATIONS_SEEN_KINDS)})`),
    index("celebrations_seen_at_idx").on(t.seenAt),
  ],
);

/**
 * Real-world services a medical communications agency offers (a fixed catalogue, the same for every
 * organization). `problems` names which of the rulebook's four problems the service points to.
 */
export const companyServices = pgTable(
  "company_services",
  {
    id: text("id").primaryKey(),
    name: text("name").notNull(),
    category: text("category").notNull(),
    /** How the service reads inside an email sentence, e.g. "congress work". */
    phrase: text("phrase").notNull(),
    description: text("description").notNull().default(""),
    problems: text("problems").array().notNull().default(sql`'{}'::text[]`),
    position: integer("position").notNull().default(0),
  },
  (t) => [unique("company_services_name_key").on(t.name)],
);

/** Which services a company offers (many-to-many). source_url is where that was seen; a fact needs one. */
export const companyServiceLinks = pgTable(
  "company_service_links",
  {
    orgId: text("org_id")
      .notNull()
      .references(() => organizations.id, { onDelete: "cascade" }),
    companyId: text("company_id")
      .notNull()
      .references(() => companies.id, { onDelete: "cascade" }),
    serviceId: text("service_id")
      .notNull()
      .references(() => companyServices.id, { onDelete: "cascade" }),
    sourceUrl: text("source_url"),
    evidence: text("evidence"),
    createdBy: text("created_by").references(() => users.id, { onDelete: "set null" }),
    createdAt: ts("created_at").notNull().defaultNow(),
  },
  (t) => [
    primaryKey({ name: "company_service_links_pkey", columns: [t.companyId, t.serviceId] }),
    index("company_service_links_service_idx").on(t.orgId, t.serviceId),
  ],
);

/** Every outreach email the agent filled in from a template, with its checklist result. Feeds the metrics. */
export const outreachDrafts = pgTable(
  "outreach_drafts",
  {
    id: text("id").primaryKey(),
    orgId: text("org_id")
      .notNull()
      .references(() => organizations.id, { onDelete: "cascade" }),
    leadId: text("lead_id")
      .notNull()
      .references(() => leads.id, { onDelete: "cascade" }),
    companyId: text("company_id").references(() => companies.id, { onDelete: "set null" }),
    templateKey: text("template_key").notNull(),
    step: integer("step").notNull(),
    problem: text("problem"),
    reader: text("reader").notNull(),
    voice: text("voice").notNull(),
    region: text("region"),
    spelling: text("spelling").notNull(),
    subject: text("subject"),
    body: text("body").notNull(),
    facts: jsonb("facts").notNull().default(sql`'[]'::jsonb`),
    checks: jsonb("checks").notNull().default(sql`'[]'::jsonb`),
    passed: integer("passed").notNull(),
    total: integer("total").notNull(),
    ready: boolean("ready").notNull(),
    createdBy: text("created_by").references(() => users.id, { onDelete: "set null" }),
    createdAt: ts("created_at").notNull().defaultNow(),
  },
  (t) => [
    check("outreach_drafts_step_check", sql`${t.step} between 1 and 3`),
    index("outreach_drafts_lead_idx").on(t.orgId, t.leadId, sql`${t.createdAt} desc`),
    index("outreach_drafts_org_time_idx").on(t.orgId, sql`${t.createdAt} desc`),
  ],
);

/** Discarding a draft deletes it. */
export const EMAIL_DRAFT_STATUSES = ["draft", "sent"] as const;

/**
 * Emails a person wrote in the app for one lead, usually started from a saved template. The agent sends a
 * draft as written (with its author's hardcoded signature) instead of writing one, then marks it sent.
 */
export const emailDrafts = pgTable(
  "email_drafts",
  {
    id: text("id").primaryKey(),
    orgId: text("org_id")
      .notNull()
      .references(() => organizations.id, { onDelete: "cascade" }),
    leadId: text("lead_id")
      .notNull()
      .references(() => leads.id, { onDelete: "cascade" }),
    templateId: text("template_id").references(() => emailTemplates.id, { onDelete: "set null" }),
    /** The template's name when the draft was made, kept if the template is later deleted. */
    templateName: text("template_name"),
    subject: text("subject").notNull().default(""),
    /** The text without the signature; the author's signature is added when it is handed to the agent. */
    body: text("body").notNull().default(""),
    status: text("status").notNull().default("draft"),
    createdBy: text("created_by").references(() => users.id, { onDelete: "set null" }),
    sentBy: text("sent_by").references(() => users.id, { onDelete: "set null" }),
    sentAt: ts("sent_at"),
    createdAt: ts("created_at").notNull().defaultNow(),
    updatedAt: ts("updated_at").notNull().defaultNow(),
  },
  (t) => [
    check("email_drafts_status_check", sql`${t.status} in (${list(EMAIL_DRAFT_STATUSES)})`),
    index("email_drafts_org_status_idx").on(t.orgId, t.status, sql`${t.createdAt} desc`),
    index("email_drafts_lead_idx").on(t.orgId, t.leadId, sql`${t.createdAt} desc`),
  ],
);
