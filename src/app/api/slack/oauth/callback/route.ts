import { getViewer, isOrgAdmin } from "@/lib/auth";
import { logError } from "@/lib/log";
import { service } from "@/server/services/base";
import { OrganizationService } from "@/server/services/organization.service";
import { exchangeCode, readState, SLACK_STATE_COOKIE } from "@/server/slack/oauth";
import { slackBack } from "../back";

export const dynamic = "force-dynamic";

const FAILED = "Slack didn't finish connecting. Please try again.";

function cookieValue(req: Request, name: string): string | undefined {
  for (const part of (req.headers.get("cookie") ?? "").split(";")) {
    const [k, ...v] = part.trim().split("=");
    if (k === name) return v.join("=") || undefined;
  }
  return undefined;
}

/** Slack sends the person back here after they picked a channel (or said no). */
export async function GET(req: Request) {
  const params = new URL(req.url).searchParams;
  const state = readState(params.get("state"), cookieValue(req, SLACK_STATE_COOKIE));
  if (!state) return slackBack(req, false, FAILED, true);
  if (params.get("error")) return slackBack(req, false, "Slack wasn't connected.", true);

  // The person who started must still be signed in here, and still allowed to manage that organization.
  const me = await getViewer();
  if (!me || me.id !== state.userId || !(await isOrgAdmin(me.id, state.orgId))) {
    return slackBack(req, false, "Only an owner or admin can do this.", true);
  }

  const code = params.get("code");
  if (!code || code.length > 500) return slackBack(req, false, FAILED, true);
  const r = await exchangeCode(code);
  if (!r.ok) {
    logError("[oxyn] Slack OAuth exchange failed", new Error(r.error));
    return slackBack(req, false, FAILED, true);
  }
  try {
    await (await service(OrganizationService)).connectSlack(state.orgId, me.id, r.install);
  } catch (err) {
    logError("[oxyn] could not save the Slack connection", err);
    return slackBack(req, false, FAILED, true);
  }
  return slackBack(req, true, "Connected to Slack. Send a test message to check it.", true);
}
