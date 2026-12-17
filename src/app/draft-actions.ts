"use server";

import { logError } from "@/lib/log";
import { revalidatePath } from "next/cache";
import { requireUser } from "@/lib/auth";
import { ctxOf, service } from "@/server/services/base";
import { EmailDraftService } from "@/server/services/email-draft.service";

export type DraftFormState = { error?: string; saved?: number; id?: string };

const TRY_AGAIN = "Couldn't save just now. Please try again.";

export async function createDraft(leadId: string, _prev: DraftFormState, form: FormData): Promise<DraftFormState> {
  const user = await requireUser();
  const raw = form.get("template_id");
  const templateId = typeof raw === "string" && raw.trim() ? raw.trim().slice(0, 80) : null;
  try {
    const r = await (await service(EmailDraftService)).create(ctxOf(user), leadId, templateId);
    if (!r.ok) return { error: r.error };
    revalidatePath(`/leads/${leadId}`);
    return { saved: Date.now(), id: r.id };
  } catch (err) {
    logError("[drafts] could not create", err);
    return { error: TRY_AGAIN };
  }
}

export async function saveDraft(id: string, leadId: string, _prev: DraftFormState, form: FormData): Promise<DraftFormState> {
  const user = await requireUser();
  try {
    const r = await (await service(EmailDraftService)).update(ctxOf(user), id, { subject: form.get("subject"), body: form.get("body") });
    if (!r.ok) return { error: r.error };
  } catch (err) {
    logError("[drafts] could not save", err);
    return { error: TRY_AGAIN };
  }
  revalidatePath(`/leads/${leadId}`);
  return { saved: Date.now() };
}

export async function discardDraft(id: string, leadId: string): Promise<void> {
  const user = await requireUser();
  await (await service(EmailDraftService)).discard(ctxOf(user), id);
  revalidatePath(`/leads/${leadId}`);
}
