// The plans OxynCRM sells, what each includes, and which Dodo products pay for them.
// Pure data and functions: safe to import from server code and tests alike.

import type { Subscription } from "@/server/payments/contracts";

export type Tier = "free" | "team" | "business";

/** Features that some plans don't include. Anything not listed here is free on every plan. */
export type Feature =
  | "leadCsv" // importing and exporting leads as CSV
  | "slackMorning" // the organization's Slack morning list
  | "campaigns"
  | "goals" // weekly goals
  | "teamInsights" // Insights for the whole team (everyone can always see their own)
  | "weeklySummary" // the Monday owner summary
  | "deals" // deal value and the pipeline
  | "mcp" // the AI assistant connection
  | "personalSlack"; // each person's own Slack reminders

export type PlanSpec = {
  tier: Tier;
  name: string;
  /** People included in the base price. */
  includedUsers: number;
  /** Whether more people can be bought on top of includedUsers. */
  extraUsers: boolean;
  /** Most leads the shared list can hold, or null for no limit. */
  leadLimit: number | null;
  features: ReadonlySet<Feature>;
};

const TEAM_FEATURES: Feature[] = ["leadCsv", "slackMorning", "campaigns", "goals", "teamInsights", "weeklySummary"];
const BUSINESS_FEATURES: Feature[] = [...TEAM_FEATURES, "deals", "mcp", "personalSlack"];

export const PLANS: Record<Tier, PlanSpec> = {
  free: { tier: "free", name: "Free", includedUsers: 3, extraUsers: false, leadLimit: 250, features: new Set() },
  team: { tier: "team", name: "Team", includedUsers: 6, extraUsers: true, leadLimit: null, features: new Set(TEAM_FEATURES) },
  business: { tier: "business", name: "Business", includedUsers: 10, extraUsers: true, leadLimit: null, features: new Set(BUSINESS_FEATURES) },
};

/**
 * Prices shown to people, in US dollars. Dodo charges what its products say, so keep these in step
 * with the products in the Dodo dashboard.
 */
export const PRICES: Record<Exclude<Tier, "free">, { monthly: number; yearly: number; extraUserMonthly: number; extraUserYearly: number }> = {
  team: { monthly: 9, yearly: 90, extraUserMonthly: 2, extraUserYearly: 20 },
  business: { monthly: 25, yearly: 250, extraUserMonthly: 2, extraUserYearly: 20 },
};

/** What each plan includes, in words, for the landing page and the Billing page. */
export const PLAN_POINTS: Record<Tier, readonly string[]> = {
  free: [`${PLANS.free.leadLimit} leads in the shared list`, "Log emails and follow-up reminders", "The weekly league and leaderboard", "Your own Insights"],
  team: ["Everything in Free", "Unlimited leads", "Import and export leads as CSV", "The Slack morning list", "Campaigns and weekly goals", "Insights for the whole team", "The Monday summary for the owner"],
  business: ["Everything in Team", "Deal values and the pipeline", "Connect an AI assistant (MCP)", "Personal Slack reminders for each person"],
};

/** What a trial gives: the top plan. */
export const TRIAL_TIER: Tier = "business";
export const TRIAL_DAYS = 7;

const RANK: Record<Tier, number> = { free: 0, team: 1, business: 2 };
export const higher = (a: Tier, b: Tier): Tier => (RANK[a] >= RANK[b] ? a : b);

/** The cheapest plan that includes a feature, for "Available on Team" messages. */
export function lowestTierWith(feature: Feature): Tier {
  return (["team", "business"] as const).find((t) => PLANS[t].features.has(feature)) ?? "business";
}

export const FEATURE_WORDS: Record<Feature, string> = {
  leadCsv: "Importing and exporting leads",
  slackMorning: "The Slack morning list",
  campaigns: "Campaigns",
  goals: "Weekly goals",
  teamInsights: "Insights for the whole team",
  weeklySummary: "The Monday summary",
  deals: "Deal values and the pipeline",
  mcp: "The AI assistant connection",
  personalSlack: "Personal Slack reminders",
};

/** "Campaigns are on the Team plan." */
export function planNeeded(feature: Feature): string {
  return `${FEATURE_WORDS[feature]} ${feature === "campaigns" || feature === "goals" || feature === "teamInsights" ? "are" : "is"} on the ${PLANS[lowestTierWith(feature)].name} plan.`;
}

export function upgradeMessage(feature: Feature): string {
  return `${planNeeded(feature)} An owner or admin can upgrade on the Billing page.`;
}

/**
 * Which plan a Dodo product id pays for, read from DODO_TEAM_PLAN_IDS and DODO_BUSINESS_PLAN_IDS
 * (comma-separated product ids, e.g. the monthly and yearly product of each plan).
 * A product in neither list pays for nothing: it can never unlock features.
 */
export function tierOfProduct(productId: string, env: Record<string, string | undefined> = process.env): Tier | null {
  const ids = (name: string) => (env[name] ?? "").split(",").map((s) => s.trim()).filter(Boolean);
  if (ids("DODO_BUSINESS_PLAN_IDS").includes(productId)) return "business";
  if (ids("DODO_TEAM_PLAN_IDS").includes(productId)) return "team";
  return null;
}

/** Subscription states that still pay for the plan. past_due keeps access while Dodo retries the card. */
const PAYING: ReadonlySet<Subscription["status"]> = new Set(["active", "trialing", "past_due"]);

export type OrgPlan = PlanSpec & {
  /** Why the organization has this plan. */
  source: "paid" | "trial" | "free";
  /** Set while the trial is running. */
  trialEndsAt: Date | null;
  /** Users the organization may have: included plus any bought. */
  userLimit: number;
  has(feature: Feature): boolean;
};

/** Works out an organization's plan from its paid subscriptions and its trial. */
export function resolvePlan(input: { trialEndsAt: Date | null; subscriptions: Subscription[] }, now: Date = new Date(), env?: Record<string, string | undefined>): OrgPlan {
  let paid: { tier: Tier; extraUsers: number } | null = null;
  for (const s of input.subscriptions) {
    if (!PAYING.has(s.status)) continue;
    // Only products listed for a plan count: a stray or unknown product never unlocks anything.
    const tier = tierOfProduct(s.planId, env);
    if (!tier) continue;
    if (!paid || higher(tier, paid.tier) !== paid.tier) paid = { tier, extraUsers: Math.max(0, s.extraUsers ?? 0) };
  }
  const trialRunning = Boolean(input.trialEndsAt && input.trialEndsAt.getTime() > now.getTime());

  let tier: Tier = paid?.tier ?? "free";
  let source: OrgPlan["source"] = paid ? "paid" : "free";
  // What they've paid for in users never shrinks because a trial is also running.
  let userLimit = PLANS[tier].includedUsers + (paid && PLANS[paid.tier].extraUsers ? paid.extraUsers : 0);
  if (trialRunning && higher(TRIAL_TIER, tier) !== tier) {
    tier = TRIAL_TIER;
    source = "trial";
    userLimit = Math.max(userLimit, PLANS[TRIAL_TIER].includedUsers);
  }
  const spec = PLANS[tier];
  return {
    ...spec,
    source,
    trialEndsAt: source === "trial" ? input.trialEndsAt : null,
    userLimit,
    has: (f) => spec.features.has(f),
  };
}


export type Interval = "month" | "year";

/**
 * The Dodo add-on that sells one extra user, for each billing period: DODO_EXTRA_USER_ADDON_MONTHLY ($2)
 * and DODO_EXTRA_USER_ADDON_YEARLY ($20). An add-on bills on its plan's cycle, so each period needs its own.
 */
export function extraUserAddon(interval: Interval, env: Record<string, string | undefined> = process.env): string | null {
  return (interval === "year" ? env.DODO_EXTRA_USER_ADDON_YEARLY : env.DODO_EXTRA_USER_ADDON_MONTHLY)?.trim() || null;
}

/** Every add-on id that counts as extra users. Empty: none configured, so every add-on counts. */
export function extraUserAddonIds(env: Record<string, string | undefined> = process.env): string[] {
  const listed = (env.DODO_EXTRA_USER_ADDON_IDS ?? "").split(",").map((s) => s.trim()).filter(Boolean);
  return [...new Set([extraUserAddon("month", env), extraUserAddon("year", env), ...listed].filter((x): x is string => Boolean(x)))];
}
