"use server";

import { revalidatePath } from "next/cache";
import { requireUser } from "@/lib/auth";
import { ctxOf, service } from "@/server/services/base";
import { TemplateService } from "@/server/services/template.service";

/* Saved email templates. Anyone in the organization can add one; changing or deleting is checked in TemplateService. */

export type TemplateFormState = { error?: string; saved?: number };

/** `id` empty = a new template. */
export async function saveTemplate(id: string, _prev: TemplateFormState, form: FormData): Promise<TemplateFormState> {
  const user = await requireUser();
  const raw = { name: form.get("name"), subject: form.get("subject"), body: form.get("body") };
  try {
    const t = await service(TemplateService);
    const r = id ? await t.update(ctxOf(user), id, raw) : await t.create(ctxOf(user), raw);
    if (!r.ok) return { error: r.error };
  } catch (err) {
    console.error("[templates] could not save", err);
    return { error: "Couldn't save just now. Please try again." };
  }
  revalidatePath("/templates");
  return { saved: Date.now() };
}

export async function deleteTemplate(id: string): Promise<void> {
  const user = await requireUser();
  await (await service(TemplateService)).remove(ctxOf(user), id);
  revalidatePath("/templates");
}

/** What the "Log an email" pop-up needs to offer templates: the team's templates and the sender's name. */
export async function templatesForTrack(): Promise<{ me: string; templates: { id: string; name: string; subject: string; body: string }[] }> {
  const user = await requireUser();
  const list = await (await service(TemplateService)).list(ctxOf(user));
  return { me: user.name, templates: list.map(({ id, name, subject, body }) => ({ id, name, subject, body })) };
}
