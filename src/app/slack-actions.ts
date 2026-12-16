"use server";

import { redirect } from "next/navigation";
import { requireAdmin, requireUser } from "@/lib/auth";
import { slackDetail } from "@/lib/slack";
import { ctxOf, service } from "@/server/services/base";
import { OrganizationService } from "@/server/services/organization.service";
import { PersonalSlackService } from "@/server/services/personal-slack.service";
import { SlackDeliveryService } from "@/server/services/slack-delivery.service";
import { WeeklySummaryService } from "@/server/services/weekly-summary.service";

const NOT_SET_UP = "Slack isn't set up yet. Follow the steps above first";

function done(ok: boolean, message: string): never {
  const qs = new URLSearchParams({ slack: ok ? "ok" : "no", msg: message.slice(0, 200) });
  redirect(`/team?${qs}`);
}

export async function disconnectSlack() {
  const user = await requireAdmin();
  let ok = true;
  try {
    await (await service(OrganizationService)).disconnectSlack(ctxOf(user));
  } catch {
    ok = false;
  }
  if (!ok) done(false, "Only an owner or admin can do this.");
  done(true, "Disconnected from Slack.");
}

export async function sendSlackTest() {
  const user = await requireAdmin();
  const r = await (await service(SlackDeliveryService)).sendTest(ctxOf(user));
  if (r.upgrade) done(false, r.upgrade);
  if (r.notSetUp) done(false, NOT_SET_UP);
  if (r.ok) done(true, "Sent to Slack.");
  done(false, `Slack didn't accept it: ${slackDetail(r.error)}.`);
}

export async function sendSlackToday() {
  const user = await requireAdmin();
  const r = await (await service(SlackDeliveryService)).sendToday(ctxOf(user));
  if (r.upgrade) done(false, r.upgrade);
  if (r.notSetUp) done(false, NOT_SET_UP);
  if (r.error) done(false, `Slack didn't accept it: ${slackDetail(r.error)}.`);
  if (!r.posted) done(true, "Nothing is due today, so nothing was sent.");
  if (r.items === 0) done(true, "Sent to Slack: this morning's digest.");
  done(true, `Sent to Slack: ${r.items} ${r.items === 1 ? "follow-up" : "follow-ups"} for ${r.people} ${r.people === 1 ? "person" : "people"}.`);
}

export async function sendWeeklySummary() {
  const user = await requireAdmin();
  const r = await (await service(WeeklySummaryService)).sendNow(ctxOf(user));
  if (r.error) done(false, r.error);
  done(true, `Sent last week's summary to ${r.sent} ${r.sent === 1 ? "place" : "places"} in Slack.`);
}

export type PersonalSlackState = { error?: string; message?: string; set?: boolean };

export async function savePersonalSlack(_prev: PersonalSlackState, form: FormData): Promise<PersonalSlackState> {
  const user = await requireUser();
  const url = form.get("url");
  const r = await (await service(PersonalSlackService)).save(ctxOf(user), typeof url === "string" ? url : "");
  if (!r.ok) return { error: r.error };
  return { set: r.set, message: r.set ? "Saved. You'll get your own message here each morning." : "Removed. You won't get a personal message any more." };
}

export async function testPersonalSlack(_prev: PersonalSlackState): Promise<PersonalSlackState> {
  const user = await requireUser();
  const r = await (await service(PersonalSlackService)).test(ctxOf(user));
  if (r.upgrade) return { error: r.upgrade };
  if (r.notSetUp) return { error: "Save your Slack link first." };
  if (!r.ok) return { error: `Slack didn't accept it: ${slackDetail(r.error)}.` };
  return { message: "Sent. Check Slack." };
}
