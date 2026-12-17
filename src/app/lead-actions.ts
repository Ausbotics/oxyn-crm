"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireUser } from "@/lib/auth";
import { isEmail } from "@/lib/format";
import { isLeadStage, LEAD_FIELDS, LEAD_NOTICE, readLeadFilters, type LeadField, type LeadFormState, type LeadInput } from "@/lib/leads";
import type { InteractionRecord } from "@/lib/interactions";
import { ctxOf, service } from "@/server/services/base";
import { AccessLinkError, AccessLinkService } from "@/server/services/access-link.service";
import { InteractionService } from "@/server/services/interaction.service";
import { LeadDenied, LeadService } from "@/server/services/lead.service";
import { PlanLimitError } from "@/server/plans/plan.service";
import { logError } from "@/lib/log";

const TAKEN = "That email is already in your organization's lead list.";
const BAD_EMAIL = "That email address doesn't look right. It should look like priya@acme.com.";
const LOCKED = "The email can only change while the lead is open. The other details can still be edited.";
const TRY_AGAIN = "Couldn't save just now. Please try again.";

function read(form: FormData): { values: Partial<Record<LeadField, string>>; input: LeadInput } {
  const values: Partial<Record<LeadField, string>> = {};
  const clean: Record<string, string | null> = {};
  for (const { key } of LEAD_FIELDS) {
    const raw = form.get(key);
    const v = typeof raw === "string" ? raw.replace(/\0/g, "").trim().slice(0, key === "notes" ? 2000 : 200) : "";
    values[key] = v;
    clean[key] = v || null;
  }
  const email = (values.email ?? "").toLowerCase();
  values.email = email;
  return { values, input: { ...(clean as Omit<LeadInput, "email">), email } };
}

function check(email: string, values: Partial<Record<LeadField, string>>): LeadFormState | null {
  if (!email) return { error: "Add an email address.", field: "email", values };
  if (!isEmail(email) || email.length > 254) return { error: BAD_EMAIL, field: "email", values };
  return null;
}

async function leadsFor() {
  const user = await requireUser();
  return { ctx: ctxOf(user), leads: await service(LeadService) };
}

async function guarded(run: () => Promise<unknown>): Promise<void> {
  let denied: string | null = null;
  try {
    await run();
  } catch (err) {
    if (!(err instanceof LeadDenied) && !(err instanceof PlanLimitError)) throw err;
    denied = err.message;
  }
  revalidatePath("/leads");
  revalidatePath("/");
  if (denied) redirect(`/leads?error=${encodeURIComponent(denied)}`);
}

export async function addLead(_prev: LeadFormState, form: FormData): Promise<LeadFormState> {
  const { ctx, leads } = await leadsFor();
  const { values, input } = read(form);
  const bad = check(input.email, values);
  if (bad) return bad;
  try {
    if ((await leads.add(ctx, input)) === "taken") return { error: TAKEN, field: "email", values };
  } catch (err) {
    if (err instanceof PlanLimitError) return { error: err.message, values };
    logError("[oxyn] could not add lead", err);
    return { error: TRY_AGAIN, values };
  }
  revalidatePath("/leads");
  return { saved: Date.now() };
}

export async function updateLead(leadId: string, _prev: LeadFormState, form: FormData): Promise<LeadFormState> {
  const { ctx, leads } = await leadsFor();
  const { values, input } = read(form);
  const bad = check(input.email, values);
  if (bad) return bad;
  try {
    const res = await leads.update(ctx, leadId, input);
    if (res === "taken") return { error: TAKEN, field: "email", values };
    if (res === "locked") return { error: LOCKED, field: "email", values };
    if (res === "missing") return { error: "That lead is no longer in the list.", values };
  } catch (err) {
    logError("[oxyn] could not update lead", err);
    return { error: TRY_AGAIN, values };
  }
  revalidatePath("/leads");
  return { saved: Date.now() };
}

export async function deleteLead(leadId: string): Promise<void> {
  const { ctx, leads } = await leadsFor();
  let gone = false;
  await guarded(async () => {
    gone = await leads.remove(ctx, leadId);
  });
  if (!gone) redirect(`/leads?error=${encodeURIComponent(LEAD_NOTICE.notOpen)}`);
}

export async function lockLead(leadId: string): Promise<void> {
  const { ctx, leads } = await leadsFor();
  const held = await leads.lock(ctx, leadId);
  revalidatePath("/leads");
  if (!held) redirect(`/leads?error=${encodeURIComponent(LEAD_NOTICE.lockTaken)}`);
}

/** Verified by user: the lead skips the outreach profile rules and can be emailed with incomplete details. */
export async function setLeadVerified(leadId: string, verified: boolean): Promise<void> {
  const { ctx, leads } = await leadsFor();
  await leads.setVerified(ctx, leadId, verified);
  revalidatePath("/leads");
  revalidatePath(`/leads/${leadId}`);
}

export async function setLeadStage(leadId: string, stage: string): Promise<void> {
  const { ctx, leads } = await leadsFor();
  const next = stage === "" ? null : isLeadStage(stage) ? stage : undefined;
  if (next === undefined) return;
  const r = await leads.setStage(ctx, leadId, next);
  revalidatePath("/leads");
  revalidatePath("/");
  if (r === "denied") redirect(`/leads?error=${encodeURIComponent(LEAD_NOTICE.notAllowed)}`);
}

export async function setLeadDeal(leadId: string, form: FormData): Promise<void> {
  const { ctx, leads } = await leadsFor();
  let r;
  try {
    r = await leads.setDeal(ctx, leadId, { value: form.get("value"), closeOn: form.get("closeOn") });
  } catch (err) {
    if (!(err instanceof PlanLimitError)) throw err;
    redirect(`/leads?error=${encodeURIComponent(err.message)}`);
  }
  revalidatePath("/leads");
  revalidatePath("/");
  if (r === "denied") redirect(`/leads?error=${encodeURIComponent(LEAD_NOTICE.notAllowed)}`);
}

export async function unlockLead(leadId: string): Promise<void> {
  const { ctx, leads } = await leadsFor();
  let freed = false;
  await guarded(async () => {
    freed = await leads.unlock(ctx, leadId);
  });
  if (!freed) redirect(`/leads?error=${encodeURIComponent(LEAD_NOTICE.unlockChanged)}`);
}

export async function deleteMatchingLeads(query: string): Promise<void> {
  const { ctx, leads } = await leadsFor();
  const filters = readLeadFilters(new URLSearchParams(query));
  await guarded(() => leads.removeMatching(ctx, { ...filters, page: 1 }));
  redirect("/leads");
}

export async function deleteAllLeads(): Promise<void> {
  await deleteMatchingLeads("");
}

export type InteractionFormState = { error?: string; saved?: number };

const INTERACTION_ERRORS = {
  missing: "That lead is no longer in the list.",
  bad_channel: "Pick what kind of touchpoint it was.",
  empty: "Write a line about what happened.",
  too_long: "Keep it under 1,000 characters.",
  bad_date: "That date doesn't look right, or it is in the future.",
  bad_reminder: "The reminder day should be from today to a year ahead.",
} as const;

export async function logInteraction(leadId: string, _prev: InteractionFormState, form: FormData): Promise<InteractionFormState> {
  const { ctx } = await leadsFor();
  let r: Awaited<ReturnType<InteractionService["log"]>>;
  try {
    r = await (await service(InteractionService)).log(ctx, leadId, { channel: form.get("channel"), note: form.get("note"), on: form.get("on"), remindOn: form.get("remindOn"), requestId: form.get("requestId") });
  } catch (err) {
    logError("[oxyn] could not log touchpoint", err);
    return { error: TRY_AGAIN };
  }
  if (r !== "saved") return { error: INTERACTION_ERRORS[r] };
  revalidatePath("/leads");
  revalidatePath("/");
  revalidatePath("/campaigns");
  revalidatePath("/leaderboard");
  return { saved: Date.now() };
}

export async function leadInteractions(leadId: string): Promise<InteractionRecord[]> {
  const { ctx } = await leadsFor();
  return (await service(InteractionService)).list(ctx, leadId, 10);
}

export type AccessLinkActionState = { error?: string; done?: number };

async function accessLinkAction(leadId: string, run: (links: AccessLinkService, ctx: ReturnType<typeof ctxOf>) => Promise<unknown>, what: string): Promise<AccessLinkActionState> {
  const { ctx } = await leadsFor();
  try {
    await run(await service(AccessLinkService), ctx);
  } catch (err) {
    if (err instanceof AccessLinkError) return { error: err.message };
    logError(`[oxyn] could not ${what}`, err);
    return { error: TRY_AGAIN };
  }
  revalidatePath(`/leads/${leadId}`);
  return { done: Date.now() };
}

/** Make a tutorial-site access link for a lead. Any member can, for a lead in their organization. */
export async function createAccessLink(leadId: string, hours: number): Promise<AccessLinkActionState> {
  return accessLinkAction(leadId, (links, ctx) => links.create(ctx, leadId, Number(hours)), "make an access link");
}

/** Revoke a tutorial-site access link. Any member can, for a link in their organization. */
export async function revokeAccessLink(leadId: string, linkId: string): Promise<AccessLinkActionState> {
  return accessLinkAction(leadId, (links, ctx) => links.revoke(ctx, linkId), "revoke an access link");
}

export async function finishTouchpointReminder(id: string): Promise<void> {
  const { ctx } = await leadsFor();
  await (await service(InteractionService)).finishReminder(ctx, id);
  revalidatePath("/");
}

export async function snoozeTouchpointReminder(id: string, days: number): Promise<void> {
  const { ctx } = await leadsFor();
  await (await service(InteractionService)).snoozeReminder(ctx, id, days);
  revalidatePath("/");
}
