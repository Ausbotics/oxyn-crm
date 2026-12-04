"use server";

import { revalidatePath } from "next/cache";
import { requireUser } from "@/lib/auth";
import { ctxOf, service } from "@/server/services/base";
import { GoalService, type GoalForm } from "@/server/services/goal.service";

export type GoalFormState = { error?: string; saved?: number };

/** Fields: `org_a`, `org_m` (the default) and `a_<userId>`, `m_<userId>` for each person. Blank = no goal. */
export async function saveGoals(_prev: GoalFormState, form: FormData): Promise<GoalFormState> {
  const user = await requireUser();
  const data: GoalForm = { org: { activities: form.get("org_a"), meetings: form.get("org_m") }, people: {} };
  for (const [k, v] of form.entries()) {
    if (k.startsWith("a_")) data.people[k.slice(2)] = { activities: v, meetings: form.get(`m_${k.slice(2)}`) };
  }
  try {
    const r = await (await service(GoalService)).save(ctxOf(user), data);
    if (!r.ok) return { error: r.error };
  } catch (err) {
    console.error("[goals] could not save", err);
    return { error: "Couldn't save just now. Please try again." };
  }
  revalidatePath("/", "layout");
  return { saved: Date.now() };
}
