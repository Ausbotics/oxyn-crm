"use server";

import { revalidatePath } from "next/cache";
import { isRedirectError } from "next/dist/client/components/redirect-error";
import { redirect } from "next/navigation";
import { requireUser } from "@/lib/auth";
import type { LastSent } from "@/lib/lead-claim";
import { ctxOf, service } from "@/server/services/base";
import { EmailService } from "@/server/services/email.service";
import { FollowUpService } from "@/server/services/follow-up.service";

/*
 * Logged emails and follow-up reminders. Every action works inside the signed-in person's current
 * organization; who may touch which email is decided by EmailService / FollowUpService.
 */

function text(form: FormData, key: string): string {
  const v = form.get(key);
  return typeof v === "string" ? v.trim() : "";
}

/* ---------- Logged emails ---------- */

export type TrackState = { errors?: { recipient?: string; notes?: string }; message?: string };

/**
 * Saves a newly logged email (or the next one of a chain), then goes to its page.
 * Problems come back to the form (nothing typed is lost) instead of opening another page.
 * When the email is for a lead on the team list, the lead is claimed in the same single statement,
 * so two people can never both email the same lead.
 */
export async function createEmail(_prev: TrackState, form: FormData): Promise<TrackState> {
  const user = await requireUser();
  try {
    const emails = await service(EmailService);
    const r = await emails.track(ctxOf(user), {
      leadId: text(form, "leadId") || null,
      recipient: text(form, "recipient"),
      notes: text(form, "notes"),
      followUpOf: text(form, "followUpOf") || null,
    });
    if (r.ok) {
      revalidatePath("/leads");
      if (r.followUpOf) {
        revalidatePath("/");
        revalidatePath(`/emails/${r.followUpOf}`);
      }
      redirect(`/emails/${r.id}`);
    }
    if ("openId" in r) redirect(`/emails/${r.openId}`);
    return { errors: r.errors, message: r.message };
  } catch (err) {
    // redirect() works by throwing; let it through.
    if (isRedirectError(err)) throw err;
    console.error("[emails] could not save email", err);
    return { message: "Couldn't save just now. Nothing was lost, so please try again." };
  }
}

/** What the "Log an email" pop-up needs from this person's settings, to say what reminder a new email will get. */
export async function trackSettings(): Promise<{ auto: boolean; days: number }> {
  const user = await requireUser();
  return (await service(EmailService)).trackSettings(ctxOf(user));
}

/**
 * The newest SENT email this person wrote to this address that has no follow-up yet, or null.
 * Only their own emails in this organization are looked at.
 */
export async function findLastSent(address: string): Promise<LastSent> {
  const user = await requireUser();
  return (await service(EmailService)).lastSentTo(ctxOf(user), address);
}

export async function markSent(emailId: string) {
  const user = await requireUser();
  if (!(await (await service(EmailService)).markSent(ctxOf(user), emailId))) redirect("/");
  revalidatePath(`/emails/${emailId}`);
  revalidatePath("/leads");
}

export async function markNotSent(emailId: string) {
  const user = await requireUser();
  if (!(await (await service(EmailService)).markNotSent(ctxOf(user), emailId))) redirect("/");
  revalidatePath(`/emails/${emailId}`);
  revalidatePath("/leads");
}

/** "They replied": ends this chain's reminders and moves the lead to "Replied". */
export async function markReplied(emailId: string) {
  const user = await requireUser();
  await (await service(EmailService)).markReplied(ctxOf(user), emailId);
  refreshReminder(emailId);
  revalidatePath("/leads");
}

/** Takes "they replied" off again. */
export async function clearReplied(emailId: string) {
  const user = await requireUser();
  await (await service(EmailService)).clearReplied(ctxOf(user), emailId);
  refreshReminder(emailId);
  revalidatePath("/leads");
}

export async function deleteEmail(emailId: string) {
  const user = await requireUser();
  const gone = await (await service(EmailService)).delete(ctxOf(user), emailId);
  revalidatePath("/leads");
  redirect(gone ? "/?deleted=1" : "/");
}

/* ---------- Follow-up reminders ---------- */

function refreshReminder(emailId: string) {
  revalidatePath("/");
  revalidatePath(`/emails/${emailId}`);
}

/**
 * Sets (or changes) the reminder on one of your own sent emails. `at` is the start of the day to follow up
 * (the browser works it out in the person's own time zone).
 */
export async function setFollowUp(emailId: string, at: string) {
  const user = await requireUser();
  await (await service(FollowUpService)).set(ctxOf(user), emailId, at);
  refreshReminder(emailId);
}

/** Pushes a reminder back by 1 or 3 days from now. */
export async function snoozeFollowUp(emailId: string, days: number) {
  const user = await requireUser();
  await (await service(FollowUpService)).snooze(ctxOf(user), emailId, days);
  refreshReminder(emailId);
}

/** "No follow-up needed": the reminder is finished. */
export async function doneFollowUp(emailId: string) {
  const user = await requireUser();
  await (await service(FollowUpService)).done(ctxOf(user), emailId);
  refreshReminder(emailId);
}
