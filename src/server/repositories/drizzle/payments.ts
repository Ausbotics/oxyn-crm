import { and, desc, eq, isNull, like, lt, ne, not, or, sql } from "drizzle-orm";
import type { Db } from "@/db";
import { payCustomers, payPayments, payRefunds, payWebhookEvents, paySubscriptions } from "@/db/schema";
import {
  asCustomerId, asPaymentId, asPlanId, asRefundId, asSubscriptionId, isPendingSubscriptionId, PENDING_SUBSCRIPTION_PREFIX, PENDING_SUBSCRIPTION_TTL_MS,
  type CurrencyCode, type Customer, type CustomerId, type Payment, type PaymentId, type PaymentRecordFilter, type PaymentStatus,
  type Refund, type RefundStatus, type Subscription, type SubscriptionId, type SubscriptionStatus,
} from "@/server/payments/contracts";
import { PaymentRecordStore } from "@/server/payments/gateway";
import { logError } from "@/lib/log";

const PROVIDER = "dodo";

const abandoned = () =>
  sql`(${paySubscriptions.status} = 'incomplete' and ${paySubscriptions.updatedAt} < now() - ${sql.raw(`interval '${Math.round(PENDING_SUBSCRIPTION_TTL_MS / 1000)} seconds'`)})`;

let noTransactions = false;

export class DrizzlePaymentStore extends PaymentRecordStore {
  constructor(private readonly db: Db) {
    super();
  }

  async save(p: Payment): Promise<void> {
    const row = {
      id: p.id, orgId: p.orgId, provider: PROVIDER, customerId: p.customerId, amountMinor: p.amount.amountMinor, refundedMinor: p.refunded.amountMinor,
      currency: p.amount.currency, status: p.status, description: p.description, actionUrl: p.actionUrl, metadata: { ...p.metadata }, createdAt: p.createdAt,
      providerUpdatedAt: p.providerUpdatedAt ?? null,
    };
    await this.db.insert(payPayments).values(row).onConflictDoUpdate({
      target: payPayments.id,
      set: {
        customerId: sql`coalesce(excluded.customer_id, ${payPayments.customerId})`,
        amountMinor: row.amountMinor, status: row.status, description: row.description, actionUrl: row.actionUrl, metadata: row.metadata,
        providerUpdatedAt: row.providerUpdatedAt,
      },
      setWhere: and(eq(payPayments.orgId, p.orgId), or(isNull(payPayments.providerUpdatedAt), sql`excluded.provider_updated_at >= ${payPayments.providerUpdatedAt}`)),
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

  async byIdempotencyKey(orgId: string, key: string): Promise<Payment | null> {
    const [r] = await this.db
      .select()
      .from(payPayments)
      .where(and(eq(payPayments.orgId, orgId), sql`${payPayments.metadata}->>'idempotency_key' = ${key}`))
      .orderBy(desc(payPayments.createdAt))
      .limit(1);
    return r ? this.toPayment(r) : null;
  }

  async saveRefund(r: Refund): Promise<void> {
    await this.db
      .insert(payRefunds)
      .values({ id: r.id, orgId: r.orgId, paymentId: r.paymentId, amountMinor: r.amount.amountMinor, currency: r.amount.currency, status: r.status, reason: r.reason, createdAt: r.createdAt })
      .onConflictDoUpdate({ target: payRefunds.id, set: { status: r.status, amountMinor: r.amount.amountMinor }, setWhere: eq(payRefunds.orgId, r.orgId) });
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
    const rows = await this.db
      .select()
      .from(paySubscriptions)
      .where(and(eq(paySubscriptions.orgId, orgId), not(abandoned())))
      .orderBy(desc(paySubscriptions.updatedAt))
      .limit(20);
    return rows.map((r) => ({ orgId: r.orgId, id: asSubscriptionId(r.id), customerId: asCustomerId(r.customerId), planId: asPlanId(r.planId), status: r.status as SubscriptionStatus, currentPeriodEnd: r.currentPeriodEnd, cancelAtPeriodEnd: r.cancelAtPeriodEnd, extraUsers: r.extraUsers, actionUrl: null }));
  }

  async rename(orgId: string, from: PaymentId, to: PaymentId): Promise<void> {
    if (from === to) return;
    await this.db.execute(sql`
      with taken as (select 1 from pay_payments where id = ${to}),
      dropped as (delete from pay_payments where org_id = ${orgId} and id = ${from} and exists (select 1 from taken) returning id),
      moved as (update pay_payments set id = ${to} where org_id = ${orgId} and id = ${from} and not exists (select 1 from taken) returning id)
      update pay_refunds set payment_id = ${to} where org_id = ${orgId} and payment_id = ${from}`);
  }

  async saveSubscription(s: Subscription): Promise<void> {
    const row = {
      id: s.id, orgId: s.orgId, provider: PROVIDER, customerId: s.customerId, planId: s.planId, status: s.status, currentPeriodEnd: s.currentPeriodEnd,
      cancelAtPeriodEnd: s.cancelAtPeriodEnd, extraUsers: Math.max(0, s.extraUsers ?? 0), providerUpdatedAt: s.providerUpdatedAt ?? null,
    };
    const upsert = this.db
      .insert(paySubscriptions)
      .values(row)
      .onConflictDoUpdate({
        target: paySubscriptions.id,
        set: {
          customerId: sql`coalesce(nullif(excluded.customer_id, ''), ${paySubscriptions.customerId})`,
          planId: sql`coalesce(nullif(excluded.plan_id, ''), ${paySubscriptions.planId})`,
          status: row.status, currentPeriodEnd: row.currentPeriodEnd, cancelAtPeriodEnd: row.cancelAtPeriodEnd, providerUpdatedAt: row.providerUpdatedAt, updatedAt: new Date(),
          // An event without the add-on list keeps the count already saved.
          ...(s.extraUsers === undefined ? {} : { extraUsers: row.extraUsers }),
        },
        setWhere: and(
          eq(paySubscriptions.orgId, s.orgId),
          or(isNull(paySubscriptions.providerUpdatedAt), sql`excluded.provider_updated_at >= ${paySubscriptions.providerUpdatedAt}`),
          or(ne(paySubscriptions.status, "canceled"), sql`excluded.status = 'canceled'`, sql`excluded.provider_updated_at > ${paySubscriptions.providerUpdatedAt}`),
        ),
      });
    const replaces = s.replaces && s.replaces !== s.id && isPendingSubscriptionId(s.replaces) ? s.replaces : null;
    if (!replaces) {
      await upsert;
      return;
    }
    await this.db.execute(sql`
      with saved as (${upsert.getSQL()})
      delete from ${paySubscriptions}
      where ${paySubscriptions.orgId} = ${s.orgId} and ${paySubscriptions.id} = ${replaces} and ${paySubscriptions.status} = 'incomplete'`);
  }

  async claimPendingSubscription(s: Subscription): Promise<boolean> {
    if (!isPendingSubscriptionId(s.id)) throw new Error(`Not a pending subscription id: ${s.id}`);
    const claimed = await this.db
      .insert(paySubscriptions)
      .values({ id: s.id, orgId: s.orgId, provider: PROVIDER, customerId: s.customerId, planId: s.planId, status: "incomplete", currentPeriodEnd: null, cancelAtPeriodEnd: false, providerUpdatedAt: null })
      .onConflictDoUpdate({
        target: paySubscriptions.id,
        set: { customerId: s.customerId, planId: s.planId, status: "incomplete", currentPeriodEnd: null, cancelAtPeriodEnd: false, providerUpdatedAt: null, updatedAt: sql`now()` },
        setWhere: and(eq(paySubscriptions.orgId, s.orgId), abandoned()),
      })
      .returning({ id: paySubscriptions.id });
    return claimed.length > 0;
  }

  async dropPendingSubscription(orgId: string, id: SubscriptionId): Promise<void> {
    if (!isPendingSubscriptionId(id)) return;
    await this.db.delete(paySubscriptions).where(and(eq(paySubscriptions.orgId, orgId), eq(paySubscriptions.id, id), eq(paySubscriptions.status, "incomplete")));
  }

  async purgeStalePendingSubscriptions(orgId: string): Promise<number> {
    const gone = await this.db
      .delete(paySubscriptions)
      .where(and(eq(paySubscriptions.orgId, orgId), abandoned(), like(paySubscriptions.id, `${PENDING_SUBSCRIPTION_PREFIX}%`)))
      .returning({ id: paySubscriptions.id });
    return gone.length;
  }

  async findSubscription(orgId: string, id: SubscriptionId): Promise<Subscription | null> {
    const [r] = await this.db.select().from(paySubscriptions).where(and(eq(paySubscriptions.orgId, orgId), eq(paySubscriptions.id, id))).limit(1);
    return r
      ? { orgId: r.orgId, id: asSubscriptionId(r.id), customerId: asCustomerId(r.customerId), planId: asPlanId(r.planId), status: r.status as SubscriptionStatus, currentPeriodEnd: r.currentPeriodEnd, cancelAtPeriodEnd: r.cancelAtPeriodEnd, extraUsers: r.extraUsers, actionUrl: null }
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

  async once(eventId: string, provider: string, act: (store: PaymentRecordStore) => Promise<void>): Promise<boolean> {
    const claim = (db: Db) => db.insert(payWebhookEvents).values({ eventId, provider }).onConflictDoNothing().returning({ id: payWebhookEvents.eventId });

    if (!noTransactions) {
      let started = false;
      try {
        return await this.db.transaction(async (tx) => {
          started = true;
          const [mine] = await claim(tx);
          if (!mine) return false;
          await act(new DrizzlePaymentStore(tx));
          return true;
        });
      } catch (err) {
        if (started || !(err instanceof Error) || !/no transactions support/i.test(err.message)) throw err;
        noTransactions = true;
      }
    }

    const [mine] = await claim(this.db);
    if (!mine) return false;
    try {
      await act(this);
    } catch (err) {
      await this.db.delete(payWebhookEvents).where(eq(payWebhookEvents.eventId, eventId)).catch((e) => logError(`[payments] couldn't release webhook claim ${eventId}`, e));
      throw err;
    }
    return true;
  }

  async markEvent(eventId: string, provider: string): Promise<void> {
    await this.db.insert(payWebhookEvents).values({ eventId, provider }).onConflictDoNothing();
  }

  async purgeWebhookEvents(olderThan: Date): Promise<number> {
    const gone = await this.db.delete(payWebhookEvents).where(lt(payWebhookEvents.processedAt, olderThan)).returning({ id: payWebhookEvents.eventId });
    return gone.length;
  }
}
