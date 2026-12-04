"use server";

import { redirect } from "next/navigation";
import { requireUser } from "@/lib/auth";
import { ctxOf, service } from "@/server/services/base";
import { BillingService } from "@/server/services/billing.service";

/* Billing. Owners and admins only (checked in BillingService). Both actions send the browser to Dodo's page to pay. */

export type BillingFormState = { error?: string };

export async function startPlan(planId: string, _prev: BillingFormState): Promise<BillingFormState> {
  const user = await requireUser();
  const r = await (await service(BillingService)).subscribe(ctxOf(user), { email: user.email, name: user.name }, planId);
  if ("error" in r) return r;
  redirect(r.url);
}

export async function payAnAmount(_prev: BillingFormState, form: FormData): Promise<BillingFormState> {
  const user = await requireUser();
  const r = await (await service(BillingService)).payOnce(ctxOf(user), { email: user.email, name: user.name }, { amountRupees: form.get("amount"), description: form.get("description") });
  if ("error" in r) return r;
  redirect(r.url);
}
