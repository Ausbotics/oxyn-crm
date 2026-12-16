import "server-only";
import { asIdempotencyKey, asPlanId, pendingSubscriptionId, type AddonLine, type CustomerId, type Payment, type Plan, type Subscription, type SubscriptionId } from "@/server/payments/contracts";
import { dodoFromEnv } from "@/server/payments/dodo";
import { PaymentError } from "@/server/payments/gateway";
import type { Repositories } from "@/server/repositories";
import { isManager, type Ctx } from "./base";
import { extraUserAddon, higher, PLANS, tierOfProduct, type Interval, type Tier } from "@/server/plans/plans";
import { PlanService, type OrgPlan } from "@/server/plans/plan.service";
import { logError } from "@/lib/log";

import { env } from "@/env";
/** Most extra users one change can ask for, so a typo can't order thousands. */
const MAX_EXTRA_USERS = 500;
const PAYING = new Set(["active", "trialing", "past_due"]);

/** $100,000, in cents. */
const MAX_ONE_OFF_MINOR = 100_000_00;

const PLANS_TTL_MS = 5 * 60 * 1000;
let plansCache: { apiKey: string; at: number; plans: Plan[] } | null = null;

async function cachedPlans(dodo: NonNullable<ReturnType<typeof dodoFromEnv>>): Promise<Plan[]> {
  const apiKey = env.dodo.apiKey ?? "";
  if (plansCache && plansCache.apiKey === apiKey && Date.now() - plansCache.at < PLANS_TTL_MS) return plansCache.plans;
  // Only products listed in DODO_TEAM_PLAN_IDS / DODO_BUSINESS_PLAN_IDS are offered: anything else would unlock nothing.
  const plans = (await dodo.subscriptions.listPlans()).filter((p) => tierOfProduct(p.id) !== null);
  plansCache = { apiKey, at: Date.now(), plans };
  return plans;
}

const keyPart = (nonce: unknown) => (typeof nonce === "string" && /^[A-Za-z0-9-]{8,64}$/.test(nonce) ? nonce : crypto.randomUUID());

const PLAN_CHECKOUT_TTL_MS = 10 * 60 * 1000;
const planCheckouts = new Map<string, { url: string; at: number }>();

/** The paid plan an organization is on now, read from its subscription. */
export type CurrentPlan = {
  id: SubscriptionId;
  productId: string;
  tier: Exclude<Tier, "free">;
  interval: Interval | null;
  extraUsers: number;
  status: Subscription["status"];
  renewsOn: Date | null;
  endsAtPeriodEnd: boolean;
};

export type BillingView = {
  configured: boolean;
  canPayOnce: boolean;
  plans: Plan[];
  plansError: string | null;
  subscriptions: Subscription[];
  payments: Payment[];
  testMode: boolean;
  /** What the organization has now: paid, trial or Free. */
  plan: Pick<OrgPlan, "tier" | "name" | "source" | "trialEndsAt" | "userLimit" | "leadLimit" | "includedUsers">;
  current: CurrentPlan | null;
  /** People who have joined. */
  members: number;
  /** Leads in the list, when the plan limits them. */
  leads: number | null;
  /** Whether extra users can be bought for each billing period. */
  extraUsersFor: Record<Interval, boolean>;
};

function currentPlanOf(subscriptions: Subscription[], plans: Plan[]): CurrentPlan | null {
  let best: CurrentPlan | null = null;
  for (const s of subscriptions) {
    const tier = tierOfProduct(s.planId);
    if (!tier || tier === "free" || !PAYING.has(s.status)) continue;
    if (best && higher(tier, best.tier) === best.tier) continue;
    best = {
      id: s.id, productId: s.planId, tier, interval: plans.find((p) => p.id === s.planId)?.interval ?? null, extraUsers: Math.max(0, s.extraUsers ?? 0),
      status: s.status, renewsOn: s.currentPeriodEnd, endsAtPeriodEnd: s.cancelAtPeriodEnd,
    };
  }
  return best;
}

export class BillingService {
  constructor(private readonly repos: Repositories) {}

  async view(ctx: Ctx): Promise<BillingView | null> {
    if (!isManager(ctx)) return null;
    const dodo = dodoFromEnv();
    const [subscriptions, payments] = await Promise.all([
      this.repos.payments.subscriptionsOf(ctx.orgId),
      this.repos.payments.list(ctx.orgId, { limit: 20 }),
      this.repos.payments.purgeStalePendingSubscriptions(ctx.orgId).catch((err) => logError("[billing] couldn't clear abandoned plan checkouts", err)),
    ]);
    let plans: Plan[] = [];
    let plansError: string | null = null;
    if (dodo) {
      try {
        plans = await cachedPlans(dodo);
      } catch (err) {
        logError("[billing] could not load plans", err);
        plansError = "Couldn't load the plans from Dodo Payments just now.";
      }
    }
    const plan = await new PlanService(this.repos).of(ctx.orgId);
    const [members, leads] = await Promise.all([this.repos.members.list(ctx.orgId).then((m) => m.length), plan.leadLimit === null ? Promise.resolve(null) : this.repos.leads.total(ctx.orgId)]);
    return {
      configured: Boolean(dodo), canPayOnce: Boolean(dodo?.payments), plans, plansError, subscriptions, payments, testMode: (env.dodo.apiKey ?? "").startsWith("dodo_test_"),
      plan: { tier: plan.tier, name: plan.name, source: plan.source, trialEndsAt: plan.trialEndsAt, userLimit: plan.userLimit, leadLimit: plan.leadLimit, includedUsers: plan.includedUsers },
      current: currentPlanOf(subscriptions, plans),
      members,
      leads,
      extraUsersFor: { month: Boolean(extraUserAddon("month")), year: Boolean(extraUserAddon("year")) },
    };
  }

  /** The offered plan behind a product id from the browser, or why it can't be used. */
  private async offeredPlan(dodo: NonNullable<ReturnType<typeof dodoFromEnv>>, planId: string): Promise<{ plan: Plan; tier: Exclude<Tier, "free"> } | { error: string }> {
    let offered: Plan[];
    try {
      offered = await cachedPlans(dodo);
    } catch (err) {
      logError("[billing] could not load plans to check the chosen one", err);
      return { error: "Couldn't load the plans from Dodo Payments just now. Please try again." };
    }
    const plan = offered.find((p) => p.id === planId);
    const tier = plan ? tierOfProduct(plan.id) : null;
    if (!plan || !tier || tier === "free") return { error: "That plan isn't available. Reload the page and pick one of the plans shown." };
    return { plan, tier };
  }

  /** The extra-user add-on line for a plan, or why it can't be bought. Extra users are whoever is over the included number. */
  private extraUsersLine(tier: Exclude<Tier, "free">, interval: Interval, extra: number): { addons: AddonLine[] } | { error: string } {
    if (extra <= 0) return { addons: [] };
    const addonId = extraUserAddon(interval);
    if (!addonId) return { error: `Extra users aren't set up for ${interval === "year" ? "yearly" : "monthly"} plans yet, so ${PLANS[tier].name} can only have ${PLANS[tier].includedUsers} people for now.` };
    return { addons: [{ addonId, quantity: extra }] };
  }

  private async paidNow(ctx: Ctx): Promise<{ dodo: NonNullable<ReturnType<typeof dodoFromEnv>>; current: CurrentPlan } | { error: string }> {
    if (!isManager(ctx)) return { error: "Only an owner or admin can change the plan." };
    const dodo = dodoFromEnv();
    if (!dodo) return { error: "Payments aren't set up yet." };
    let plans: Plan[] = [];
    try {
      plans = await cachedPlans(dodo);
    } catch {
      // The interval is only needed for extra users; a missing one is reported where it matters.
    }
    const current = currentPlanOf(await this.repos.payments.subscriptionsOf(ctx.orgId), plans);
    if (!current) return { error: "There's no paid plan to change yet. Choose a plan first." };
    return { dodo, current };
  }

  /** Move a paid plan to another plan or billing period. Upgrades start now; anything else waits for the next billing date. */
  async switchPlan(ctx: Ctx, planId: string): Promise<{ ok: string } | { error: string }> {
    const now = await this.paidNow(ctx);
    if ("error" in now) return now;
    const { dodo, current } = now;
    if (current.productId === planId) return { error: "You're already on that plan." };
    const chosen = await this.offeredPlan(dodo, planId);
    if ("error" in chosen) return chosen;
    const members = (await this.repos.members.list(ctx.orgId)).length;
    const line = this.extraUsersLine(chosen.tier, chosen.plan.interval, Math.max(0, members - PLANS[chosen.tier].includedUsers));
    if ("error" in line) return line;
    const upgrade = higher(chosen.tier, current.tier) === chosen.tier && chosen.tier !== current.tier;
    try {
      await dodo.subscriptions.changePlan(ctx.orgId, current.id, { planId: asPlanId(planId), addons: line.addons, when: upgrade ? "now" : "next_billing_date" });
    } catch (err) {
      return { error: this.words(err) };
    }
    await this.audit(ctx, "billing.switch_plan", { from: current.productId, to: planId, when: upgrade ? "now" : "next_billing_date" });
    const name = `${PLANS[chosen.tier].name} (${chosen.plan.interval === "year" ? "yearly" : "monthly"})`;
    return { ok: upgrade ? `You're on ${name} now. Dodo charges the difference for the rest of this period.` : `You'll move to ${name} on your next billing date. Nothing changes until then.` };
  }

  /** Set how many people the paid plan has room for. More starts now; fewer waits for the next billing date. */
  async setUsers(ctx: Ctx, raw: unknown): Promise<{ ok: string } | { error: string }> {
    const now = await this.paidNow(ctx);
    if ("error" in now) return now;
    const { dodo, current } = now;
    const total = Number(String(raw ?? "").trim());
    const included = PLANS[current.tier].includedUsers;
    const members = (await this.repos.members.list(ctx.orgId)).length;
    if (!Number.isInteger(total) || total < included || total > included + MAX_EXTRA_USERS) return { error: `Enter a whole number from ${included} to ${included + MAX_EXTRA_USERS}.` };
    if (total < members) return { error: `${members} people are in the organization, so you need room for at least ${members}. Remove someone on the Team page first to go lower.` };
    const extra = total - included;
    if (extra === current.extraUsers) return { error: `Your plan already has room for ${total} people.` };
    if (!current.interval) return { error: "Couldn't read your plan from Dodo Payments just now. Please try again." };
    const line = this.extraUsersLine(current.tier, current.interval, extra);
    if ("error" in line) return line;
    const more = extra > current.extraUsers;
    try {
      await dodo.subscriptions.changePlan(ctx.orgId, current.id, { planId: asPlanId(current.productId), addons: line.addons, when: more ? "now" : "next_billing_date" });
    } catch (err) {
      return { error: this.words(err) };
    }
    await this.audit(ctx, "billing.set_users", { from: included + current.extraUsers, to: total });
    return { ok: more ? `Room for ${total} people now. Dodo charges the difference for the rest of this period.` : `From your next billing date you'll have room for ${total} people. Until then nothing changes.` };
  }

  /** Stop the paid plan at the end of the period that's been paid for. */
  async cancelPlan(ctx: Ctx): Promise<{ ok: string } | { error: string }> {
    const now = await this.paidNow(ctx);
    if ("error" in now) return now;
    try {
      await now.dodo.subscriptions.cancel(ctx.orgId, now.current.id, true);
    } catch (err) {
      return { error: this.words(err) };
    }
    await this.audit(ctx, "billing.cancel_plan", { plan: now.current.productId });
    return { ok: "Your plan stops at the end of this billing period. After that the organization moves to Free; nothing is deleted." };
  }

  private async audit(ctx: Ctx, action: string, meta: Record<string, unknown>) {
    await this.repos.audit.record({ orgId: ctx.orgId, actorId: ctx.userId, action, targetType: "organization", targetId: ctx.orgId, meta }).catch((err) => logError(`[billing] couldn't write the audit line ${action}`, err));
  }

  async subscribe(ctx: Ctx, person: { email: string; name: string }, planId: string, nonce: unknown): Promise<{ url: string } | { error: string }> {
    if (!isManager(ctx)) return { error: "Only an owner or admin can start a plan." };
    const dodo = dodoFromEnv();
    if (!dodo) return { error: "Payments aren't set up yet." };
    // The plan id comes from the browser: only open a checkout for a plan the Billing page offers.
    const chosen = await this.offeredPlan(dodo, planId);
    if ("error" in chosen) return chosen;
    const subs = await this.repos.payments.subscriptionsOf(ctx.orgId);
    if (currentPlanOf(subs, [])) return { error: "You already have a paid plan. Use Switch on the plan you want instead." };
    // Everyone already in the organization needs a place: anyone over the plan's included users is an extra user.
    const members = (await this.repos.members.list(ctx.orgId)).length;
    const line = this.extraUsersLine(chosen.tier, chosen.plan.interval, Math.max(0, members - PLANS[chosen.tier].includedUsers));
    if ("error" in line) return line;
    const key = `${ctx.orgId}:${planId}:${keyPart(nonce)}`;
    const now = Date.now();
    for (const [k, v] of planCheckouts) if (now - v.at > PLAN_CHECKOUT_TTL_MS) planCheckouts.delete(k);
    const opened = planCheckouts.get(key);
    if (opened) return { url: opened.url };
    const idempotencyKey = asIdempotencyKey(key);
    const pendingId = pendingSubscriptionId(idempotencyKey);
    let customer: CustomerId;
    try {
      customer = await this.customerFor(ctx, person, dodo);
    } catch (err) {
      return { error: this.words(err) };
    }
    let claimed: boolean;
    try {
      claimed = await this.repos.payments.claimPendingSubscription({
        orgId: ctx.orgId, id: pendingId, customerId: customer, planId: asPlanId(planId), status: "incomplete", currentPeriodEnd: null, cancelAtPeriodEnd: false, actionUrl: null, providerUpdatedAt: null,
      });
    } catch (err) {
      logError(`[billing] couldn't save the pending plan ${pendingId}`, err);
      return { error: "We couldn't record the plan here just now. Nothing has been charged. Please try again." };
    }
    if (!claimed) return { error: "A checkout for this plan is already open. Finish paying there, or reload this page to start again." };
    try {
      const sub = await dodo.subscriptions.start({ orgId: ctx.orgId, customerId: customer, planId: asPlanId(planId), addons: line.addons, idempotencyKey });
      if (!sub.actionUrl) throw new PaymentError("provider_error", "Dodo Payments didn't give a page to pay on.");
      planCheckouts.set(key, { url: sub.actionUrl, at: now });
      return { url: sub.actionUrl };
    } catch (err) {
      await this.repos.payments.dropPendingSubscription(ctx.orgId, pendingId).catch((e) => logError(`[billing] couldn't remove the pending plan ${pendingId}`, e));
      return { error: this.words(err) };
    }
  }

  async payOnce(ctx: Ctx, person: { email: string; name: string }, input: { amountDollars: unknown; description: unknown; nonce: unknown }): Promise<{ url: string } | { error: string }> {
    if (!isManager(ctx)) return { error: "Only an owner or admin can take a payment." };
    const dodo = dodoFromEnv();
    if (!dodo?.payments) return { error: "One-off payments aren't set up yet (DODO_PRODUCT_ID)." };
    const dollars = Number(String(input.amountDollars ?? "").replace(/[,$\s]/g, ""));
    const minor = Math.round(dollars * 100);
    if (!Number.isFinite(dollars) || minor < 100 || minor > MAX_ONE_OFF_MINOR) return { error: "Enter an amount from $1 to $100,000." };
    const description = typeof input.description === "string" ? input.description.trim().slice(0, 200) : "";
    const key = `${ctx.orgId}:once:${keyPart(input.nonce)}`;
    const earlier = await this.repos.payments.byIdempotencyKey(ctx.orgId, key).catch((err) => {
      logError("[billing] couldn't look for an earlier payment", err);
      return null;
    });
    if (earlier) {
      if (earlier.status === "requires_action" && earlier.actionUrl) return { url: earlier.actionUrl };
      return { error: "That payment was already started. Reload the page to take another one." };
    }
    let p: Payment;
    try {
      const customer = await this.customerFor(ctx, person, dodo);
      p = await dodo.payments.createPayment({
        orgId: ctx.orgId,
        amount: { amountMinor: minor, currency: "USD" },
        customerId: customer,
        description: description || undefined,
        idempotencyKey: asIdempotencyKey(key),
      });
    } catch (err) {
      return { error: this.words(err) };
    }
    if (!p.actionUrl) return { error: "Dodo Payments didn't give a page to pay on." };
    try {
      await this.repos.payments.save(p);
    } catch (err) {
      logError(`[billing] payment page made but not saved ${p.id}`, err);
      return { error: "The payment page was made, but we couldn't record it here. Nothing has been charged. Please try again." };
    }
    await this.repos.audit
      .record({ orgId: ctx.orgId, actorId: ctx.userId, action: "payment.start", targetType: "payment", targetId: p.id, meta: { amountMinor: minor } })
      .catch((err) => logError(`[billing] couldn't write the audit line for ${p.id}`, err));
    return { url: p.actionUrl };
  }

  private async customerFor(ctx: Ctx, person: { email: string; name: string }, dodo: NonNullable<ReturnType<typeof dodoFromEnv>>) {
    const known = await this.repos.payments.customerByEmail(ctx.orgId, person.email);
    if (known) return known.id;
    const created = await dodo.subscriptions.createCustomer({ orgId: ctx.orgId, email: person.email, name: person.name });
    await this.repos.payments.saveCustomer(created);
    return created.id;
  }

  private words(err: unknown): string {
    if (err instanceof PaymentError) return err.message;
    logError("[billing]", err);
    return "Couldn't reach Dodo Payments just now. Please try again.";
  }
}
