"use server";

import { revalidatePath } from "next/cache";
import { requireUser } from "@/lib/auth";
import { CAMPAIGN_KINDS } from "@/lib/campaigns";
import { ctxOf, service } from "@/server/services/base";
import { CampaignService } from "@/server/services/campaign.service";
import { logError } from "@/lib/log";

export type CampaignFormState = { error?: string; saved?: number };

export async function createCampaign(_prev: CampaignFormState, form: FormData): Promise<CampaignFormState> {
  const user = await requireUser();
  const targets: Record<string, unknown> = {};
  for (const k of CAMPAIGN_KINDS) targets[k] = form.get(`t_${k}`);
  try {
    const r = await (await service(CampaignService)).create(ctxOf(user), { name: form.get("name"), tag: form.get("tag"), startsOn: form.get("startsOn"), endsOn: form.get("endsOn"), targets });
    if (!r.ok) return { error: r.error };
  } catch (err) {
    logError("[campaigns] could not save", err);
    return { error: "Couldn't save just now. Please try again." };
  }
  revalidatePath("/campaigns");
  return { saved: Date.now() };
}

export async function updateCampaign(id: string, _prev: CampaignFormState, form: FormData): Promise<CampaignFormState> {
  const targets: Record<string, unknown> = {};
  for (const k of CAMPAIGN_KINDS) targets[k] = form.get(`t_${k}`);
  return run(id, "update campaign", (s, c) => s.update(c, id, { name: form.get("name"), tag: form.get("tag"), startsOn: form.get("startsOn"), endsOn: form.get("endsOn"), targets }));
}

export async function archiveCampaign(id: string): Promise<void> {
  const user = await requireUser();
  await (await service(CampaignService)).archive(ctxOf(user), id);
  revalidatePath("/campaigns");
}

export type ActionState = { error?: string; saved?: number };
const FAILED: ActionState = { error: "Couldn't save just now. Please try again." };
const refresh = (id: string) => {
  revalidatePath("/campaigns");
  revalidatePath(`/campaigns/${id}`);
};

async function run(id: string, what: string, fn: (svc: CampaignService, ctx: ReturnType<typeof ctxOf>) => Promise<{ ok: true } | { ok: false; error: string }>): Promise<ActionState> {
  const user = await requireUser();
  try {
    const r = await fn(await service(CampaignService), ctxOf(user));
    if (!r.ok) return { error: r.error };
  } catch (err) {
    logError(`[campaigns] could not ${what}`, err);
    return FAILED;
  }
  refresh(id);
  return { saved: Date.now() };
}

export async function addMetricAction(campaignId: string, _prev: ActionState, form: FormData): Promise<ActionState> {
  return run(campaignId, "add tracker", (s, c) => s.addMetric(c, campaignId, { name: form.get("name"), unit: form.get("unit"), baseline: form.get("baseline"), target: form.get("target") }));
}

export async function updateMetricAction(campaignId: string, metricId: string, _prev: ActionState, form: FormData): Promise<ActionState> {
  return run(campaignId, "update tracker", (s, c) => s.updateMetric(c, campaignId, metricId, { name: form.get("name"), unit: form.get("unit"), baseline: form.get("baseline"), target: form.get("target") }));
}

export async function logMetricAction(campaignId: string, metricId: string, _prev: ActionState, form: FormData): Promise<ActionState> {
  return run(campaignId, "log count", (s, c) => s.logMetric(c, campaignId, metricId, { day: form.get("day"), value: form.get("value") }));
}

export async function setMyTargetsAction(campaignId: string, _prev: ActionState, form: FormData): Promise<ActionState> {
  const raw: Record<string, unknown> = {};
  for (const k of CAMPAIGN_KINDS) if (form.has(`t_${k}`)) raw[k] = form.get(`t_${k}`);
  return run(campaignId, "save targets", (s, c) => s.setMyTargets(c, campaignId, raw));
}

export async function addFieldAction(campaignId: string, _prev: ActionState, form: FormData): Promise<ActionState> {
  return run(campaignId, "add field", (s, c) => s.addField(c, campaignId, { label: form.get("label"), value: form.get("value") }));
}

export async function updateFieldAction(campaignId: string, fieldId: string, _prev: ActionState, form: FormData): Promise<ActionState> {
  return run(campaignId, "update field", (s, c) => s.updateField(c, campaignId, fieldId, { label: form.get("label"), value: form.get("value") }));
}

export async function removeMetricAction(campaignId: string, metricId: string): Promise<void> {
  const user = await requireUser();
  await (await service(CampaignService)).removeMetric(ctxOf(user), campaignId, metricId);
  refresh(campaignId);
}

export async function deleteEntryAction(campaignId: string, metricId: string, day: string): Promise<void> {
  const user = await requireUser();
  await (await service(CampaignService)).deleteEntry(ctxOf(user), campaignId, metricId, day);
  refresh(campaignId);
}

export async function removeFieldAction(campaignId: string, fieldId: string): Promise<void> {
  const user = await requireUser();
  await (await service(CampaignService)).removeField(ctxOf(user), campaignId, fieldId);
  refresh(campaignId);
}
