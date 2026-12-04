import { and, desc, eq, sql } from "drizzle-orm";
import type { Db } from "@/db";
import { payCustomers, payPayments, payRefunds, payWebhookEvents, paySubscriptions } from "@/db/schema";
import {
  asCustomerId, asPaymentId, asPlanId, asRefundId, asSubscriptionId,
  type CurrencyCode, type Customer, type CustomerId, type Payment, type PaymentId, type PaymentRecordFilter, type PaymentStatus,
  type Refund, type RefundStatus, type Subscription, type SubscriptionId, type SubscriptionStatus,
} from "@/server/payments/contracts";
import { PaymentRecordStore } from "@/server/payments/gateway";

const PROVIDER = "dodo";

/** Our own copy of payments, on Postgres. Every read and write names the organization. */
export class DrizzlePaymentStore extends PaymentRecordStore {
  constructor(private readonly db: Db) {
    super();
  }

  async save(p: Payment): Promise<void> {
    const row = {
      id: p.id, orgId: p.orgId, provider: PROVIDER, customerId: p.customerId, amountMinor: p.amount.amountMinor, refundedMinor: p.refunded.amountMinor,
      currency: p.amount.currency, status: p.status, description: p.description, actionUrl: p.actionUrl, metadata: { ...p.metadata }, createdAt: p.createdAt,
    };
    // An id already saved for another organization is never overwritten from here.
    await this.db.insert(payPayments).values(row).onConflictDoUpdate({
      target: payPayments.id,
      set: { customerId: row.customerId, amountMinor: row.amountMinor, status: row.status, description: row.description, actionUrl: row.actionUrl, metadata: row.metadata },
      setWhere: eq(payPayments.orgId, p.orgId),
    });
  }

  private toPayment(r: typeof payPayments.$inferSelect): Payment {
    const currency = r.currency as CurrencyCode;
    return {
      orgId: r.orgId, id: asPaymentId(r.id), customerId: r.customerId ? asCustomerId(r.customerId) : null,
      amount: { amountMinor: r.amountMinor, currency }, refunded: { amountMinor: r.refundedMinor, currency },
      status: r.status as PaymentStatus, description: r.description, actionUrl: r.actionUrl, createdAt: r.createdAt, metadata: r.metadata,
    };
  }

  async find(orgId: string, id: PaymentId): Promise<Payment | null> {
    const [r] = await this.db.select().from(payPayments).where(and(eq(payPayments.orgId, orgId), eq(payPayments.id, id))).limit(1);
    return r ? this.toPayment(r) : null;
  }

  async list(orgId: string, f: PaymentRecordFilter = {}): Promise<Payment[]> {
    const rows = await this.db
      .select()
      .from(payPayments)
      .where(and(eq(payPayments.orgId, orgId), f.customerId ? eq(payPayments.customerId, f.customerId) : undefined, f.status ? eq(payPayments.status, f.status) : undefined))
      .orderBy(desc(payPayments.createdAt))
      .limit(Math.min(f.limit ?? 50, 200))
      .offset(f.offset ?? 0);
    return rows.map((r) => this.toPayment(r));
  }

  async saveRefund(r: Refund): Promise<void> {
    await this.db
      .insert(payRefunds)
      .values({ id: r.id, orgId: r.orgId, paymentId: r.paymentId, amountMinor: r.amount.amountMinor, currency: r.amount.currency, status: r.status, reason: r.reason, createdAt: r.createdAt })
      .onConflictDoUpdate({ target: payRefunds.id, set: { status: r.status, amountMinor: r.amount.amountMinor }, setWhere: eq(payRefunds.orgId, r.orgId) });
    // What has been refunded on the payment is always the sum of its refunds that went through.
    await this.db
      .update(payPayments)
      .set({ refundedMinor: sql`coalesce((select sum(${payRefunds.amountMinor}) from ${payRefunds} where ${payRefunds.orgId} = ${r.orgId} and ${payRefunds.paymentId} = ${r.paymentId} and ${payRefunds.status} = 'succeeded'), 0)` })
      .where(and(eq(payPayments.orgId, r.orgId), eq(payPayments.id, r.paymentId)));
  }

  async refundsOf(orgId: string, paymentId: PaymentId): Promise<Refund[]> {
    const rows = await this.db.select().from(payRefunds).where(and(eq(payRefunds.orgId, orgId), eq(payRefunds.paymentId, paymentId))).orderBy(desc(payRefunds.createdAt));
    return rows.map((r) => ({ orgId: r.orgId, id: asRefundId(r.id), paymentId: asPaymentId(r.paymentId), amount: { amountMinor: r.amountMinor, currency: r.currency as CurrencyCode }, status: r.status as RefundStatus, reason: r.reason, createdAt: r.createdAt }));
  }

  async customer(orgId: string, id: CustomerId): Promise<Customer | null> {
    const [r] = await this.db.select().from(payCustomers).where(and(eq(payCustomers.orgId, orgId), eq(payCustomers.id, id))).limit(1);
    return r ? { orgId: r.orgId, id: asCustomerId(r.id), email: r.email, name: r.name } : null;
  }

  async saveCustomer(c: Customer): Promise<void> {
    await this.db
      .insert(payCustomers)
      .values({ id: c.id, orgId: c.orgId, provider: PROVIDER, email: c.email, name: c.name })
      .onConflictDoUpdate({ target: payCustomers.id, set: { email: c.email, name: c.name }, setWhere: eq(payCustomers.orgId, c.orgId) });
  }

  async customerByEmail(orgId: string, email: string): Promise<Customer | null> {
    const [r] = await this.db.select().from(payCustomers).where(and(eq(payCustomers.orgId, orgId), sql`lower(${payCustomers.email}) = lower(${email})`)).limit(1);
    return r ? { orgId: r.orgId, id: asCustomerId(r.id), email: r.email, name: r.name } : null;
  }

  async subscriptionsOf(orgId: string): Promise<Subscription[]> {
    const rows = await this.db.select().from(paySubscriptions).where(eq(paySubscriptions.orgId, orgId)).orderBy(desc(paySubscriptions.updatedAt)).limit(20);
    return rows.map((r) => ({ orgId: r.orgId, id: asSubscriptionId(r.id), customerId: asCustomerId(r.customerId), planId: asPlanId(r.planId), status: r.status as SubscriptionStatus, currentPeriodEnd: r.currentPeriodEnd, cancelAtPeriodEnd: r.cancelAtPeriodEnd, actionUrl: null }));
  }

  async rename(orgId: string, from: PaymentId, to: PaymentId): Promise<void> {
    if (from === to) return;
    // Only when the real id isn't saved yet; refunds that already point at the old id follow it.
    const [taken] = await this.db.select({ id: payPayments.id }).from(payPayments).where(eq(payPayments.id, to)).limit(1);
    if (taken) {
      await this.db.delete(payPayments).where(and(eq(payPayments.orgId, orgId), eq(payPayments.id, from)));
      return;
    }
    await this.db.update(payPayments).set({ id: to }).where(and(eq(payPayments.orgId, orgId), eq(payPayments.id, from)));
    await this.db.update(payRefunds).set({ paymentId: to }).where(and(eq(payRefunds.orgId, orgId), eq(payRefunds.paymentId, from)));
  }

  async saveSubscription(s: Subscription): Promise<void> {
    const row = { id: s.id, orgId: s.orgId, provider: PROVIDER, customerId: s.customerId, planId: s.planId, status: s.status, currentPeriodEnd: s.currentPeriodEnd, cancelAtPeriodEnd: s.cancelAtPeriodEnd };
    await this.db
      .insert(paySubscriptions)
      .values(row)
      .onConflictDoUpdate({ target: paySubscriptions.id, set: { customerId: row.customerId, planId: row.planId, status: row.status, currentPeriodEnd: row.currentPeriodEnd, cancelAtPeriodEnd: row.cancelAtPeriodEnd, updatedAt: new Date() }, setWhere: eq(paySubscriptions.orgId, s.orgId) });
  }

  async findSubscription(orgId: string, id: SubscriptionId): Promise<Subscription | null> {
    const [r] = await this.db.select().from(paySubscriptions).where(and(eq(paySubscriptions.orgId, orgId), eq(paySubscriptions.id, id))).limit(1);
    return r
      ? { orgId: r.orgId, id: asSubscriptionId(r.id), customerId: asCustomerId(r.customerId), planId: asPlanId(r.planId), status: r.status as SubscriptionStatus, currentPeriodEnd: r.currentPeriodEnd, cancelAtPeriodEnd: r.cancelAtPeriodEnd, actionUrl: null }
      : null;
  }

  async orgOfPayment(id: PaymentId): Promise<string | null> {
    const [r] = await this.db.select({ orgId: payPayments.orgId }).from(payPayments).where(eq(payPayments.id, id)).limit(1);
    return r?.orgId ?? null;
  }

  async orgOfSubscription(id: SubscriptionId): Promise<string | null> {
    const [r] = await this.db.select({ orgId: paySubscriptions.orgId }).from(paySubscriptions).where(eq(paySubscriptions.id, id)).limit(1);
    return r?.orgId ?? null;
  }

  async eventSeen(eventId: string): Promise<boolean> {
    const [r] = await this.db.select({ id: payWebhookEvents.eventId }).from(payWebhookEvents).where(eq(payWebhookEvents.eventId, eventId)).limit(1);
    return Boolean(r);
  }

  async markEvent(eventId: string, provider: string): Promise<void> {
    await this.db.insert(payWebhookEvents).values({ eventId, provider }).onConflictDoNothing();
  }
}
