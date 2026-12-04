"use server";

import { redirect } from "next/navigation";
import { requireAdmin } from "@/lib/auth";
import { slackDetail } from "@/lib/slack";
import { ctxOf, service } from "@/server/services/base";
import { SlackDeliveryService } from "@/server/services/slack-delivery.service";

/* Slack buttons on the Team page. Owners and admins only; each organization posts to its own channel. */

const NOT_SET_UP = "Slack isn't set up yet. Follow the steps above first";

function done(ok: boolean, message: string): never {
  const qs = new URLSearchParams({ slack: ok ? "ok" : "no", msg: message.slice(0, 200) });
  redirect(`/team?${qs}`);
}

export async function sendSlackTest() {
  const user = await requireAdmin();
  const r = await (await service(SlackDeliveryService)).sendTest(ctxOf(user));
  if (r.notSetUp) done(false, NOT_SET_UP);
  if (r.ok) done(true, "Sent to Slack.");
  done(false, `Slack didn't accept it: ${slackDetail(r.error)}.`);
}

export async function sendSlackToday() {
  const user = await requireAdmin();
  const r = await (await service(SlackDeliveryService)).sendToday(ctxOf(user));
  if (r.notSetUp) done(false, NOT_SET_UP);
  if (r.error) done(false, `Slack didn't accept it: ${slackDetail(r.error)}.`);
  if (!r.posted) done(true, "Nothing is due today, so nothing was sent.");
  if (r.items === 0) done(true, "Sent to Slack: this morning's digest.");
  done(true, `Sent to Slack: ${r.items} ${r.items === 1 ? "follow-up" : "follow-ups"} for ${r.people} ${r.people === 1 ? "person" : "people"}.`);
}
