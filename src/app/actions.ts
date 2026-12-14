"use server";

import { revalidatePath } from "next/cache";
import { isRedirectError } from "next/dist/client/components/redirect-error";
import { redirect } from "next/navigation";
import { requireUser } from "@/lib/auth";
import type { FollowableRecord } from "@/server/repositories/contracts/email";
import { ctxOf, service } from "@/server/services/base";
import { EmailService } from "@/server/services/email.service";
import { FollowUpService } from "@/server/services/follow-up.service";
import { logError } from "@/lib/log";

function text(form: FormData, key: string): string {
  const v = form.get(key);
  return typeof v === "string" ? v.trim() : "";
}

export type TrackState = {
  errors?: { recipient?: string; notes?: string; subject?: string; body?: string };
  message?: string;
};

export async function createEmail(
  _prev: TrackState,
  form: FormData,
): Promise<TrackState> {
  const user = await requireUser();
  try {
    const emails = await service(EmailService);
    const r = await emails.track(ctxOf(user), {
      leadId: text(form, "leadId") || null,
      recipient: text(form, "recipient"),
      notes: text(form, "notes"),
      followUpOf: text(form, "followUpOf") || null,
      closing: text(form, "closing") === "1",
      subject: text(form, "subject"),
      body: text(form, "body"),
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
    if (isRedirectError(err)) throw err;
    logError("[emails] could not save email", err);
    return {
      message: "Couldn't save just now. Nothing was lost, so please try again.",
    };
  }
}

export async function trackSettings(): Promise<{
  auto: boolean;
  days: number;
}> {
  const user = await requireUser();
  return (await service(EmailService)).trackSettings(ctxOf(user));
}

export async function findFollowable(address: string): Promise<FollowableRecord[]> {
  const user = await requireUser();
  return (await service(EmailService)).followableTo(ctxOf(user), address);
}

export async function markSent(emailId: string) {
  const user = await requireUser();
  if (!(await (await service(EmailService)).markSent(ctxOf(user), emailId)))
    redirect("/");
  revalidatePath(`/emails/${emailId}`);
  revalidatePath("/leads");
}

export async function markNotSent(emailId: string) {
  const user = await requireUser();
  if (!(await (await service(EmailService)).markNotSent(ctxOf(user), emailId)))
    redirect("/");
  revalidatePath(`/emails/${emailId}`);
  revalidatePath("/leads");
}

/** Sets (ISO time, later than now) or clears (null) when an unsent email is to be sent. Returns why it failed, or null. */
export async function scheduleEmail(emailId: string, when: string | null): Promise<string | null> {
  const user = await requireUser();
  const r = await (await service(EmailService)).schedule(ctxOf(user), emailId, when);
  if (!r.ok) return r.error;
  revalidatePath(`/emails/${emailId}`);
  return null;
}

export async function markReplied(emailId: string) {
  const user = await requireUser();
  await (await service(EmailService)).markReplied(ctxOf(user), emailId);
  refreshReminder(emailId);
  revalidatePath("/leads");
}

export async function clearReplied(emailId: string) {
  const user = await requireUser();
  await (await service(EmailService)).clearReplied(ctxOf(user), emailId);
  refreshReminder(emailId);
  revalidatePath("/leads");
}

/** Redirects home once it's gone; otherwise says why it stayed. */
export async function deleteEmail(emailId: string): Promise<string> {
  const user = await requireUser();
  const gone = await (await service(EmailService)).delete(ctxOf(user), emailId);
  if (!gone) return "This email wasn't deleted. If a later email follows on from it, delete that one first.";
  revalidatePath("/leads");
  redirect("/?deleted=1");
}

function refreshReminder(emailId: string) {
  revalidatePath("/");
  revalidatePath(`/emails/${emailId}`);
}

export async function setFollowUp(emailId: string, at: string) {
  const user = await requireUser();
  await (await service(FollowUpService)).set(ctxOf(user), emailId, at);
  refreshReminder(emailId);
}

export async function snoozeFollowUp(emailId: string, days: number) {
  const user = await requireUser();
  await (await service(FollowUpService)).snooze(ctxOf(user), emailId, days);
  refreshReminder(emailId);
}

export async function doneFollowUp(emailId: string) {
  const user = await requireUser();
  await (await service(FollowUpService)).done(ctxOf(user), emailId);
  refreshReminder(emailId);
}
