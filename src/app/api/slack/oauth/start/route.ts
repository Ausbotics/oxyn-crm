import { env } from "@/env";
import { getViewer } from "@/lib/auth";
import { appUrl } from "@/lib/slack";
import { limitAttempts } from "@/server/auth/rate-limit";
import { authorizeUrl, makeState, SLACK_OAUTH_PATH, SLACK_STATE_COOKIE, slackOAuthReady } from "@/server/slack/oauth";
import { slackBack } from "../back";

export const dynamic = "force-dynamic";

/** "Add to Slack": sends an owner or admin to Slack to pick the channel for this organization's messages. */
export async function GET(req: Request) {
  if (req.headers.has("next-router-prefetch")) return new Response(null, { status: 204, headers: { "Cache-Control": "no-store" } });
  const me = await getViewer();
  if (!me) return Response.redirect(`${appUrl() || new URL(req.url).origin}/login`, 303);
  if (!me.orgId || (me.orgRole !== "owner" && me.orgRole !== "admin")) return slackBack(req, false, "Only an owner or admin can do this.");
  if (!slackOAuthReady()) return slackBack(req, false, "Add to Slack isn't set up on this server yet.");
  if (!(await limitAttempts(`slack-oauth|${me.id}`, { window: 60 * 60, max: 20 })).allowed) {
    return slackBack(req, false, "Slack didn't finish connecting. Please try again.");
  }

  const { state, nonce } = makeState(me.orgId, me.id);
  const res = new Response(null, { status: 303, headers: { Location: authorizeUrl(state), "Cache-Control": "no-store" } });
  const cookie = [
    `${SLACK_STATE_COOKIE}=${nonce}`,
    `Path=${SLACK_OAUTH_PATH}`,
    "Max-Age=600",
    "HttpOnly",
    "SameSite=Lax",
    env.isProd ? "Secure" : "",
  ].filter(Boolean);
  res.headers.append("Set-Cookie", cookie.join("; "));
  return res;
}
