"use server";

import { revalidatePath } from "next/cache";
import { requireUser } from "@/lib/auth";
import { CAMPAIGN_KINDS } from "@/lib/campaigns";
import { ctxOf, service } from "@/server/services/base";
import { CampaignService } from "@/server/services/campaign.service";

/* Campaigns. Anyone sees progress; making and archiving is checked in CampaignService (owner or admin). */

export type CampaignFormState = { error?: string; saved?: number };

export async function createCampaign(_prev: CampaignFormState, form: FormData): Promise<CampaignFormState> {
  const user = await requireUser();
  const targets: Record<string, unknown> = {};
  for (const k of CAMPAIGN_KINDS) targets[k] = form.get(`t_${k}`);
  try {
    const r = await (await service(CampaignService)).create(ctxOf(user), { name: form.get("name"), tag: form.get("tag"), startsOn: form.get("startsOn"), endsOn: form.get("endsOn"), targets });
    if (!r.ok) return { error: r.error };
  } catch (err) {
    console.error("[campaigns] could not save", err);
    return { error: "Couldn't save just now. Please try again." };
  }
  revalidatePath("/campaigns");
  return { saved: Date.now() };
}

export async function archiveCampaign(id: string): Promise<void> {
  const user = await requireUser();
  await (await service(CampaignService)).archive(ctxOf(user), id);
  revalidatePath("/campaigns");
}
