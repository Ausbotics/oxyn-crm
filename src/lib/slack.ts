/*
 * Slack morning reminder: the message and the posting (server only, no database here).
 * Each organization posts to its own channel, through the Slack "Incoming Webhook" link saved in its
 * settings (organizations.slack_webhook_url). The old single link in SLACK_WEBHOOK_URL is only used when
 * there is exactly one organization (see FollowUpService.webhookFor), so lists never mix organizations.
 */
import { money, type Pipeline } from "@/lib/deals";
import type { DueItem } from "@/lib/follow-up-time";
import { LEAD_STAGES, STAGE_LABEL } from "@/lib/leads";

export const SLACK_ZONE = "Asia/Kolkata";
const MAX_LINES_PER_PERSON = 8;
const MAX_BLOCKS = 50;
const MAX_TEXT = 3000;

export type PersonDue = { name: string; items: DueItem[] };
/** The rest of the morning digest: leads that went quiet, and how yesterday went. Both optional. */
export type DigestExtra = {
  cold?: { total: number; fresh: number; shown: { id: string; label: string; company: string | null; days: number; by: string | null }[]; afterDays: number };
  yesterday?: { total: number; rows: { name: string; sent: number }[] } | null;
  pipeline?: Pipeline | null;
  /** Replaces the heading, e.g. "Your morning" for a personal message. */
  title?: string;
};
export type SlackBlock = Record<string, unknown>;
export type SlackMessage = { blocks: SlackBlock[]; text: string };

/**
 * Whether this is a real Slack webhook address: https, exactly hooks.slack.com (no port, no name or password in front,
 * no extra query), and one of Slack's own paths. The server posts to whatever is saved, so anything else
 * would let an organization admin make the server call an address of their choice.
 */
export function isSlackWebhook(raw: string): boolean {
  if (raw.length > 300) return false;
  let u: URL;
  try {
    u = new URL(raw);
  } catch {
    return false;
  }
  return (
    u.protocol === "https:" &&
    u.hostname === "hooks.slack.com" &&
    !u.port &&
    !u.username &&
    !u.password &&
    !u.search &&
    !u.hash &&
    /^\/(?:services|workflows|triggers)\/[A-Za-z0-9/_-]+$/.test(u.pathname)
  );
}

/** An organization's saved Slack link, but only when it passes `isSlackWebhook` (else null, as if not set). */
export const ownWebhook = (saved: string | null | undefined): string | null => {
  const s = saved?.trim() ?? "";
  return s && isSlackWebhook(s) ? s : null;
};

/** What Slack (or the network) may say back that is safe to show as it is. Anything else is shown as "an unexpected answer". */
const KNOWN_DETAIL = /^(?:[a-z_]{1,60}|Slack took too long to answer|couldn't reach Slack|Slack answered with \d{3}|Only an admin can do this)$/;
export const slackDetail = (error: string | undefined): string => (error && KNOWN_DETAIL.test(error) ? error : "an unexpected answer");

/**
 * The only sentences /team?slack=...&msg=... may print (the address can be typed by anyone, so the Team page
 * shows a message only when it is exactly one of the ones the Slack buttons make).
 */
export function isSlackNotice(msg: string): boolean {
  return (
    msg === "Sent to Slack." ||
    msg === "Slack isn't set up yet. Follow the steps above first" ||
    msg === "Nothing is due today, so nothing was sent." ||
    msg === "Sent to Slack: this morning's digest." ||
    /^Sent to Slack: \d{1,6} (?:follow-up|follow-ups) for \d{1,6} (?:person|people)\.$/.test(msg) ||
    /^Slack didn't accept it: (?:[a-z_]{1,60}|Slack took too long to answer|couldn't reach Slack|Slack answered with \d{3}|Only an admin can do this|an unexpected answer)\.$/.test(msg)
  );
}

/** The old app-wide link (SLACK_WEBHOOK_URL), or null. */
export const envWebhook = (): string | null => process.env.SLACK_WEBHOOK_URL?.trim() || null;

/**
 * Whether the app-wide SLACK_WEBHOOK_URL is set. Kept for older callers; an organization's own
 * link is the real answer (FollowUpService.webhookFor).
 */
export const slackIsSetUp = () => Boolean(envWebhook());

/** The app's public address, without a trailing slash (APP_URL, else the Vercel production address). */
export function appUrl(): string {
  const set = process.env.APP_URL?.trim().replace(/\/+$/, "");
  if (set) return set;
  const vercel = process.env.VERCEL_PROJECT_PRODUCTION_URL?.trim().replace(/\/+$/, "");
  return vercel ? `https://${vercel.replace(/^https?:\/\//, "")}` : "";
}

/** Slack treats & < > as special. */
const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
const clip = (s: string, n: number) => (s.length > n ? `${s.slice(0, n - 1).trimEnd()}…` : s);

const dayKeyIn = (d: Date, zone: string) => new Intl.DateTimeFormat("en-CA", { timeZone: zone }).format(d);

/** "due today" / "2 days late", counted in the organization's days (India unless it says otherwise). */
export function dueWordsIndia(dueAt: string, now: Date, zone: string = SLACK_ZONE): string {
  const days = Math.round((Date.parse(dayKeyIn(new Date(dueAt), zone)) - Date.parse(dayKeyIn(now, zone))) / 86_400_000);
  if (days >= 0) return "due today";
  return `${-days} ${days === -1 ? "day" : "days"} late`;
}

function lineFor(item: DueItem, base: string, now: Date, zone: string): string {
  const who = item.name?.trim() ? `${item.name.trim()} (${item.email})` : item.email;
  const parts = [clip(esc(who), 90)];
  if (item.subject?.trim()) parts.push(clip(esc(item.subject.trim()), 80));
  parts.push(dueWordsIndia(item.dueAt, now, zone));
  if (base) parts.push(`<${base}/emails/${item.id}|Open>`);
  return `• ${parts.join(" — ")}`;
}

/** A time zone name Intl understands, else India's. */
function safeZone(zone: string | undefined): string {
  if (!zone) return SLACK_ZONE;
  try {
    new Intl.DateTimeFormat("en-GB", { timeZone: zone });
    return zone;
  } catch {
    return SLACK_ZONE;
  }
}

/** The morning list as Slack blocks plus a plain-text fallback. Pure: same input, same output. */
export function buildMorningMessage(groups: PersonDue[], base: string, now: Date = new Date(), timeZone?: string, extra?: DigestExtra): SlackMessage {
  const zone = safeZone(timeZone);
  const people = groups.filter((g) => g.items.length > 0);
  const when = new Intl.DateTimeFormat("en-GB", { timeZone: zone, weekday: "long", day: "numeric", month: "long" }).format(now);
  const title = extra ? `${extra.title ?? "Morning digest"} · ${when}` : `Follow-ups for today · ${when}`;
  const total = people.reduce((n, g) => n + g.items.length, 0);

  const blocks: SlackBlock[] = [{ type: "header", text: { type: "plain_text", text: title, emoji: false } }];
  // Room for the header, the footer and one "and N more people" note.
  const room = MAX_BLOCKS - 3;
  const shown = people.slice(0, room);

  for (const g of shown) {
    const head = `*${esc(g.name)}* · ${g.items.length} due`;
    const lines = g.items.slice(0, MAX_LINES_PER_PERSON).map((i) => lineFor(i, base, now, zone));
    const more = g.items.length - lines.length;
    if (more > 0) lines.push(`and ${more} more`);
    let body = [head, ...lines].join("\n");
    if (body.length > MAX_TEXT) {
      // Drop lines from the end until it fits.
      while (lines.length > 1 && [head, ...lines, "and more"].join("\n").length > MAX_TEXT) lines.pop();
      body = [head, ...lines, "and more"].join("\n");
      if (body.length > MAX_TEXT) body = clip(body, MAX_TEXT);
    }
    blocks.push({ type: "section", text: { type: "mrkdwn", text: body } });
  }
  if (people.length > shown.length) {
    blocks.push({ type: "section", text: { type: "mrkdwn", text: `and ${people.length - shown.length} more people` } });
  }
  const notes: string[] = [];
  const cold = extra?.cold;
  if (cold && cold.fresh > 0) {
    const lines = cold.shown.map((l) => {
      const parts = [clip(esc(l.label), 60)];
      if (l.company?.trim()) parts.push(clip(esc(l.company.trim()), 40));
      parts.push(`${l.days} days ago${l.by ? ` by ${clip(esc(l.by), 30)}` : ""}`);
      return `• ${parts.join(" — ")}${base ? ` — <${base}/leads?q=${encodeURIComponent(l.label)}|Open>` : ""}`;
    });
    if (cold.fresh > lines.length) lines.push(`and ${cold.fresh - lines.length} more`);
    blocks.push({ type: "section", text: { type: "mrkdwn", text: [`*Gone quiet* · ${cold.fresh} ${cold.fresh === 1 ? "lead" : "leads"} with no reply after ${cold.afterDays} days${cold.total > cold.fresh ? ` (${cold.total} quiet in all)` : ""}`, ...lines].join("\n").slice(0, MAX_TEXT) } });
    notes.push(`${cold.fresh} gone quiet`);
  }
  const pipe = extra?.pipeline;
  if (pipe) {
    const inPlay = LEAD_STAGES.filter((st) => st !== "won" && st !== "lost" && pipe.stages[st].count > 0);
    if (inPlay.length > 0 || pipe.won.count > 0) {
      const line = inPlay.map((st) => `${STAGE_LABEL[st]} ${pipe.stages[st].count}${pipe.stages[st].value > 0 ? ` (${money(pipe.stages[st].value)})` : ""}`).join(" · ");
      blocks.push({ type: "section", text: { type: "mrkdwn", text: [`*Pipeline*`, line || "Nothing in play", `Won this month: ${money(pipe.won.value)} (${pipe.won.count})`].join("\n") } });
    }
  }
  const yday = extra?.yesterday;
  if (yday && yday.total > 0) {
    const medal = ["1.", "2.", "3.", "4.", "5."];
    const lines = yday.rows.slice(0, 5).map((r, i) => `${medal[i]} ${clip(esc(r.name), 40)} — ${r.sent} ${r.sent === 1 ? "email" : "emails"}`);
    blocks.push({ type: "section", text: { type: "mrkdwn", text: [`*Yesterday's league* · ${yday.total} ${yday.total === 1 ? "email" : "emails"} sent in all`, ...lines].join("\n") } });
    notes.push(`${yday.total} sent yesterday`);
  }
  blocks.push({ type: "context", elements: [{ type: "mrkdwn", text: "Sent by OxynCRM. Change reminders on each email's page." }] });

  const head = people.length ? `${total} due across ${people.length} ${people.length === 1 ? "person" : "people"}` : "nothing due";
  const text = `${title}: ${[head, ...notes].join(", ")}`;
  return { blocks, text };
}

export type SlackResult = { ok: boolean; error?: string };

/** Post to a channel through its webhook link. Never throws; the link is never put in an error. */
export async function postToSlack(url: string | null, blocks: SlackBlock[], text: string): Promise<SlackResult> {
  if (!url) return { ok: false, error: "Slack isn't set up yet" };
  if (!isSlackWebhook(url)) return { ok: false, error: "The Slack link isn't a Slack address (it should start with https://hooks.slack.com/)" };
  const ctl = new AbortController();
  const timer = setTimeout(() => ctl.abort(), 10_000);
  try {
    const res = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ text, blocks }),
      // Slack answers a webhook directly. Never follow a redirect to somewhere else.
      redirect: "error",
      signal: ctl.signal,
    });
    if (res.ok) return { ok: true };
    const body = (await res.text().catch(() => "")).trim().slice(0, 120);
    return { ok: false, error: body || `Slack answered with ${res.status}` };
  } catch (err) {
    const timedOut = err instanceof Error && err.name === "AbortError";
    return { ok: false, error: timedOut ? "Slack took too long to answer" : "couldn't reach Slack" };
  } finally {
    clearTimeout(timer);
  }
}
