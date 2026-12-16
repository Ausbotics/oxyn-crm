import { appUrl } from "@/lib/slack";
import { SLACK_OAUTH_PATH, SLACK_STATE_COOKIE } from "@/server/slack/oauth";

/** Back to the team page with a notice. The message must be one isSlackNotice accepts, or the page won't show it. */
export function slackBack(req: Request, ok: boolean, msg: string, clearCookie = false): Response {
  const qs = new URLSearchParams({ tab: "organization", slack: ok ? "ok" : "no", msg });
  const res = new Response(null, {
    status: 303,
    headers: { Location: `${appUrl() || new URL(req.url).origin}/team?${qs}`, "Cache-Control": "no-store" },
  });
  if (clearCookie) res.headers.append("Set-Cookie", `${SLACK_STATE_COOKIE}=; Path=${SLACK_OAUTH_PATH}; Max-Age=0; HttpOnly; SameSite=Lax`);
  return res;
}
