"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireUser } from "@/lib/auth";
import { ctxOf, service } from "@/server/services/base";
import { BillingService } from "@/server/services/billing.service";

export type BillingFormState = { error?: string };

export async function startPlan(planId: string, _prev: BillingFormState, form: FormData): Promise<BillingFormState> {
  const user = await requireUser();
  const r = await (await service(BillingService)).subscribe(ctxOf(user), { email: user.email, name: user.name }, planId, form.get("nonce"));
  if ("error" in r) return r;
  redirect(r.url);
}

export async function payAnAmount(_prev: BillingFormState, form: FormData): Promise<BillingFormState> {
  const user = await requireUser();
  const r = await (await service(BillingService)).payOnce(ctxOf(user), { email: user.email, name: user.name }, { amountDollars: form.get("amount"), description: form.get("description"), nonce: form.get("nonce") });
  if ("error" in r) return r;
  redirect(r.url);
}

function back(r: { ok: string } | { error: string }): never {
  const qs = new URLSearchParams("ok" in r ? { done: r.ok.slice(0, 240) } : { problem: r.error.slice(0, 240) });
  revalidatePath("/billing");
  redirect(`/billing?${qs}`);
}

export async function switchPlan(planId: string): Promise<void> {
  const user = await requireUser();
  back(await (await service(BillingService)).switchPlan(ctxOf(user), planId));
}

export async function setPlanUsers(_prev: BillingFormState, form: FormData): Promise<BillingFormState> {
  const user = await requireUser();
  const r = await (await service(BillingService)).setUsers(ctxOf(user), form.get("users"));
  if ("error" in r) return r;
  back(r);
}

export async function cancelPlan(): Promise<void> {
  const user = await requireUser();
  back(await (await service(BillingService)).cancelPlan(ctxOf(user)));
}
