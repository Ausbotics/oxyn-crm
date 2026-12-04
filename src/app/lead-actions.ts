"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireUser } from "@/lib/auth";
import { isEmail } from "@/lib/format";
import { isLeadStage, LEAD_FIELDS, LEAD_NOTICE, readLeadFilters, type LeadField, type LeadFormState, type LeadInput } from "@/lib/leads";
import type { InteractionRecord } from "@/lib/interactions";
import { ctxOf, service } from "@/server/services/base";
import { InteractionService } from "@/server/services/interaction.service";
import { LeadDenied, LeadService } from "@/server/services/lead.service";

const TAKEN = "That email is already in your organization's lead list.";
const BAD_EMAIL = "That email address doesn't look right. It should look like priya@acme.com.";
const LOCKED = "The email can only change while the lead is open. The other details can still be edited.";
const TRY_AGAIN = "Couldn't save just now. Please try again.";

/** What was typed, trimmed and cut to length. Empty details become null. */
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

/** Back to the list with a plain-words message when the person isn't allowed (an admin action by a member). */
async function guarded(run: () => Promise<unknown>): Promise<void> {
  let denied: string | null = null;
  try {
    await run();
  } catch (err) {
    if (!(err instanceof LeadDenied)) throw err;
    denied = err.message;
  }
  revalidatePath("/leads");
  if (denied) redirect(`/leads?error=${encodeURIComponent(denied)}`);
}

/** Anyone in the organization can add a lead. The same address can't be in the organization's list twice. */
export async function addLead(_prev: LeadFormState, form: FormData): Promise<LeadFormState> {
  const { ctx, leads } = await leadsFor();
  const { values, input } = read(form);
  const bad = check(input.email, values);
  if (bad) return bad;
  try {
    if ((await leads.add(ctx, input)) === "taken") return { error: TAKEN, field: "email", values };
  } catch (err) {
    console.error("[openrate] could not add lead", err);
    return { error: TRY_AGAIN, values };
  }
  revalidatePath("/leads");
  return { saved: Date.now() };
}

/** Anyone can edit the details. The email itself only changes while the lead is open. */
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
    console.error("[openrate] could not update lead", err);
    return { error: TRY_AGAIN, values };
  }
  revalidatePath("/leads");
  return { saved: Date.now() };
}

/** Owner or admin only, and only while the lead is open. */
export async function deleteLead(leadId: string): Promise<void> {
  const { ctx, leads } = await leadsFor();
  let gone = false;
  await guarded(async () => {
    gone = await leads.remove(ctx, leadId);
  });
  // Someone else may have held or emailed it first. The row comes back with this notice.
  if (!gone) redirect(`/leads?error=${encodeURIComponent(LEAD_NOTICE.notOpen)}`);
}

/** Anyone in the organization: holds an open lead for themselves without logging an email. */
export async function lockLead(leadId: string): Promise<void> {
  const { ctx, leads } = await leadsFor();
  const held = await leads.lock(ctx, leadId);
  revalidatePath("/leads");
  // Someone else got there first. The row comes back with this notice.
  if (!held) redirect(`/leads?error=${encodeURIComponent(LEAD_NOTICE.lockTaken)}`);
}

/** The person who contacted the lead (or an owner or admin) moves it along: replied, interested, meeting, won, lost. "" clears it. */
export async function setLeadStage(leadId: string, stage: string): Promise<void> {
  const { ctx, leads } = await leadsFor();
  const next = stage === "" ? null : isLeadStage(stage) ? stage : undefined;
  if (next === undefined) return;
  const r = await leads.setStage(ctx, leadId, next);
  revalidatePath("/leads");
  if (r === "denied") redirect(`/leads?error=${encodeURIComponent(LEAD_NOTICE.notAllowed)}`);
}

/** What the deal is worth and when it should close. Empty boxes clear them. Same people as the stage. */
export async function setLeadDeal(leadId: string, form: FormData): Promise<void> {
  const { ctx, leads } = await leadsFor();
  const r = await leads.setDeal(ctx, leadId, { value: form.get("value"), closeOn: form.get("closeOn") });
  revalidatePath("/leads");
  revalidatePath("/");
  if (r === "denied") redirect(`/leads?error=${encodeURIComponent(LEAD_NOTICE.notAllowed)}`);
}

/** Owner or admin only: makes a held or contacted lead open again and tells the person who had it. */
export async function unlockLead(leadId: string): Promise<void> {
  const { ctx, leads } = await leadsFor();
  let freed = false;
  await guarded(async () => {
    freed = await leads.unlock(ctx, leadId);
  });
  if (!freed) redirect(`/leads?error=${encodeURIComponent(LEAD_NOTICE.unlockChanged)}`);
}

/**
 * Owner or admin only: deletes every lead that matches the filters in `query` (the page's address bar),
 * or the whole list when there are none. Held and contacted leads go too; logged emails are not touched.
 */
export async function deleteMatchingLeads(query: string): Promise<void> {
  const { ctx, leads } = await leadsFor();
  const filters = readLeadFilters(new URLSearchParams(query));
  await guarded(() => leads.removeMatching(ctx, { ...filters, page: 1 }));
  redirect("/leads");
}

/** Owner or admin only: empties the organization's whole lead list. */
export async function deleteAllLeads(): Promise<void> {
  await deleteMatchingLeads("");
}

/* ---------- Other touchpoints: LinkedIn, call, WhatsApp, meeting, informal chat ---------- */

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
  const r = await (await service(InteractionService)).log(ctx, leadId, { channel: form.get("channel"), note: form.get("note"), on: form.get("on"), remindOn: form.get("remindOn") });
  if (r !== "saved") return { error: INTERACTION_ERRORS[r] };
  revalidatePath("/leads");
  return { saved: Date.now() };
}

/** The lead's recent touchpoints (for the pop-up). */
export async function leadInteractions(leadId: string): Promise<InteractionRecord[]> {
  const { ctx } = await leadsFor();
  return (await service(InteractionService)).list(ctx, leadId, 10);
}

/** Done / snooze for a touchpoint reminder on Home. */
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
