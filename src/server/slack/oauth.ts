import "server-only";
import { createHmac, randomBytes, timingSafeEqual } from "node:crypto";
import { WebClient } from "@slack/web-api";
import { env } from "@/env";
import { appUrl, isSlackWebhook } from "@/lib/slack";
import { derivedKey } from "@/server/crypto/keys";

/**
 * "Add to Slack": the OAuth v2 flow with only the incoming-webhook scope. Slack asks the person which channel to post
 * to and hands back a webhook link for it, which is saved as the organization's Slack link. No bot token is kept.
 *
 * The state sent to Slack names the organization and person and is signed, so it can't be changed on the way back.
 * Its nonce must also match a short-lived cookie, so a link started in someone else's browser can't finish in ours.
 */

export const SLACK_STATE_COOKIE = "oxyn_slack_oauth";
export const SLACK_OAUTH_PATH = "/api/slack/oauth";
const STATE_LABEL = "oxyn:slack-oauth-state:v1";
const STATE_TTL_MS = 10 * 60_000;

export type SlackInstall = {
  url: string;
  teamName: string | null;
  channel: string | null;
  configUrl: string | null;
};

export type SlackState = { orgId: string; userId: string; nonce: string };

export const slackOAuthReady = (): boolean => Boolean(env.slackOAuth && appUrl());

export const redirectUri = (): string => `${appUrl()}${SLACK_OAUTH_PATH}/callback`;

const sign = (body: string) => createHmac("sha256", derivedKey(STATE_LABEL)).update(body).digest("base64url");

export function makeState(orgId: string, userId: string, now = Date.now()): { state: string; nonce: string } {
  const nonce = randomBytes(18).toString("base64url");
  const body = Buffer.from(JSON.stringify({ o: orgId, u: userId, n: nonce, e: now + STATE_TTL_MS })).toString("base64url");
  return { state: `${body}.${sign(body)}`, nonce };
}

export function readState(state: string | null, cookieNonce: string | undefined, now = Date.now()): SlackState | null {
  if (!state || !cookieNonce || state.length > 1000) return null;
  const [body, mac, extra] = state.split(".");
  if (!body || !mac || extra !== undefined) return null;
  const want = Buffer.from(sign(body));
  const got = Buffer.from(mac);
  if (want.length !== got.length || !timingSafeEqual(want, got)) return null;
  let data: { o?: unknown; u?: unknown; n?: unknown; e?: unknown };
  try {
    data = JSON.parse(Buffer.from(body, "base64url").toString("utf8"));
  } catch {
    return null;
  }
  if (typeof data.o !== "string" || typeof data.u !== "string" || typeof data.n !== "string" || typeof data.e !== "number") return null;
  if (data.e < now) return null;
  const a = Buffer.from(data.n);
  const b = Buffer.from(cookieNonce);
  if (a.length !== b.length || !timingSafeEqual(a, b)) return null;
  return { orgId: data.o, userId: data.u, nonce: data.n };
}

export function authorizeUrl(state: string): string {
  const cfg = env.slackOAuth;
  if (!cfg) throw new Error("Slack OAuth is not configured");
  const qs = new URLSearchParams({ client_id: cfg.clientId, scope: "incoming-webhook", redirect_uri: redirectUri(), state });
  return `https://slack.com/oauth/v2/authorize?${qs}`;
}

const shortText = (v: unknown, n: number): string | null => (typeof v === "string" && v.trim() ? v.trim().slice(0, n) : null);

/** Slack's page for this webhook, shown as a link, so only an https slack.com address is kept. */
function slackPage(v: unknown): string | null {
  if (typeof v !== "string" || v.length > 300) return null;
  try {
    const u = new URL(v);
    return u.protocol === "https:" && (u.hostname === "slack.com" || u.hostname.endsWith(".slack.com")) ? u.toString() : null;
  } catch {
    return null;
  }
}

/** Trades the code Slack sent back for the webhook, through Slack's Node SDK. Errors are short Slack error codes, safe to log. */
export async function exchangeCode(code: string): Promise<{ ok: true; install: SlackInstall } | { ok: false; error: string }> {
  const cfg = env.slackOAuth;
  if (!cfg) return { ok: false, error: "not_configured" };
  try {
    const data = await new WebClient(undefined, { timeout: 10_000, retryConfig: { retries: 1 } }).oauth.v2.access({
      client_id: cfg.clientId,
      client_secret: cfg.clientSecret,
      code,
      redirect_uri: redirectUri(),
    });
    const hook = data.incoming_webhook;
    const url = hook?.url ?? "";
    if (!isSlackWebhook(url)) return { ok: false, error: "no_webhook" };
    return {
      ok: true,
      install: {
        url,
        teamName: shortText(data.team?.name, 100),
        channel: shortText(hook?.channel, 100),
        configUrl: slackPage(hook?.configuration_url),
      },
    };
  } catch (err) {
    const e = err as { code?: unknown; data?: { error?: unknown } };
    return { ok: false, error: shortText(e.data?.error, 60) ?? shortText(e.code, 60) ?? "unreachable" };
  }
}
