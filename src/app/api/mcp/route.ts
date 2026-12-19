import { createHash, timingSafeEqual } from "node:crypto";
import { NextResponse } from "next/server";
import { getRepositories } from "@/server/repositories";
import { service, type Ctx } from "@/server/services/base";
import { EmailService, parseSchedule, type ResultsFilter } from "@/server/services/email.service";
import { FollowUpService } from "@/server/services/follow-up.service";
import { GameService } from "@/server/services/game.service";
import { LeadService } from "@/server/services/lead.service";
import { PlanLimitError, PlanService } from "@/server/plans/plan.service";
import { upgradeMessage } from "@/server/plans/plans";
import { DigestService } from "@/server/services/digest.service";
import { CampaignService } from "@/server/services/campaign.service";
import { InteractionService } from "@/server/services/interaction.service";
import { INTERACTION_CHANNELS } from "@/lib/interactions";
import { TemplateService } from "@/server/services/template.service";
import { isLeadStage, LEAD_FIELDS, LEAD_STAGES, LEAD_TABS, readLeadFilters, type LeadInput, type LeadRecord } from "@/lib/leads";
import { isEmail } from "@/lib/format";
import type { OrgRole } from "@/domain/types";
import { TeamError, TeamService } from "@/server/services/team.service";
import { LeadDenied } from "@/server/services/lead.service";
import { CompanyService } from "@/server/services/company.service";
import { COMPANY_FIELDS, type CompanyRecord } from "@/lib/companies";
import { OutreachError, OutreachService } from "@/server/services/outreach.service";
import { PROBLEM_KEYS, isProblem, isVoice, type Spelling, type Step } from "@/lib/outreach/rulebook";
import type { MapOptions } from "@/lib/outreach/mapping";
import { EmailDraftService } from "@/server/services/email-draft.service";
import { NO_SIGNATURE, signatureFor, signatureOut } from "@/lib/outreach/signatures";
import { signatureHtml } from "@/lib/outreach/signature-html";
import { EMAIL_STATUSES as EMAIL_DRAFT_STATUSES, EMAIL_TYPES, type EmailType } from "@/domain/types";
import type { EmailDraftStatus } from "@/lib/email-drafts";

import { env } from "@/env";
import { logError } from "@/lib/log";
import { requireMcpAuth } from "@better-auth/mcp";
import { getAuth } from "@/server/auth/auth";
import { mcpResource } from "@/server/auth/mcp-oauth";
export const dynamic = "force-dynamic";

const PROTOCOL = "2025-06-18";
const NO_STORE = { "Cache-Control": "no-store" };

type Rpc = { jsonrpc: "2.0"; id?: string | number | null; method: string; params?: Record<string, unknown> };

const digest = (v: string) => createHash("sha256").update(v).digest();
const same = (a: string, b: string) => timingSafeEqual(digest(a), digest(b));

const MAX_BODY_BYTES = 64 * 1024;
const MAX_BATCH = 20;
const RATE = { window: 60, max: 120 };

/**
 * The token is accepted only as `Authorization: Bearer <token>`, never in the
 * URL (URLs end up in access logs). To revoke or rotate it, change
 * MCP_ACCESS_TOKEN and redeploy; the old token stops working immediately.
 */
function bearerToken(req: Request): string | null {
  const secret = env.mcp.accessToken;
  if (!secret || secret.length < 24) return null;
  const m = /^Bearer\s+(\S+)\s*$/i.exec(req.headers.get("authorization") ?? "");
  const presented = m?.[1] ?? "";
  return same(presented, secret) ? presented : null;
}

/** Per-caller limit keyed on a hash of the static token, or of the signed-in person for OAuth. Fails closed: if the counter can't be read, the request is refused. */
async function rateLimited(key: string): Promise<number | null> {
  try {
    const id = "rate-limit:mcp:" + createHash("sha256").update(key).digest("hex");
    const counters = (await getRepositories()).rateLimits;
    const { count, secondsLeft } = await counters.hit(id, RATE.window);
    if (Math.random() < 0.01) void counters.purgeEnded("rate-limit:").catch(() => { });
    return count <= RATE.max ? null : Math.max(1, secondsLeft);
  } catch (e) {
    logError("[mcp] rate limit counter failed", e);
    return RATE.window;
  }
}

/** Reads the body as text, stopping as soon as it passes the cap. Returns null when too large. */
async function readCapped(req: Request): Promise<string | null> {
  const declared = Number(req.headers.get("content-length") ?? "");
  if (Number.isFinite(declared) && declared > MAX_BODY_BYTES) return null;
  if (!req.body) return "";
  const reader = req.body.getReader();
  const chunks: Uint8Array[] = [];
  let size = 0;
  for (; ;) {
    const { done, value } = await reader.read();
    if (done) break;
    size += value.byteLength;
    if (size > MAX_BODY_BYTES) {
      await reader.cancel().catch(() => { });
      return null;
    }
    chunks.push(value);
  }
  return Buffer.concat(chunks).toString("utf8");
}

async function contextFor(): Promise<Ctx> {
  const email = env.mcp.userEmail;
  if (!email) throw new Error("MCP_USER_EMAIL is not set.");
  const repos = await getRepositories();
  const user = await repos.users.findByEmail(email);
  if (!user) throw new Error("The MCP account was not found.");
  const orgs = (await repos.members.listForUser(user.id)).filter((m) => !m.suspended && !m.paused);
  const slug = env.mcp.orgSlug;
  const org = slug ? orgs.find((o) => o.slug === slug) : orgs[0];
  if (!org) throw new Error("No active organization for the MCP account.");
  return {
    userId: user.id,
    userName: user.name,
    orgId: org.orgId,
    orgRole: org.role,
    role: org.role === "member" ? "user" : "admin",
  };
}

/**
 * The person and organization behind an OAuth token (src/server/auth/mcp-oauth.ts). Checked on every request, so
 * disconnecting the agent, removing or pausing someone, or pausing the organization cuts it off at once.
 */
async function contextForOAuth(userId: string, orgId: string, clientId: string | null): Promise<Ctx> {
  if (!userId || !orgId || !clientId) throw new AccessError();
  const repos = await getRepositories();
  // Disconnected in Settings → Agents: refused straight away, even while the token is still unexpired.
  if (!(await repos.agents.isConnected(userId, clientId, orgId))) throw new AccessError();
  const user = await repos.users.findById(userId);
  if (!user || !user.active) throw new AccessError();
  const org = (await repos.members.listForUser(user.id)).find((m) => m.orgId === orgId && !m.suspended && !m.paused);
  if (!org) throw new AccessError();
  return {
    userId: user.id,
    userName: user.name,
    orgId: org.orgId,
    orgRole: org.role,
    role: org.role === "member" ? "user" : "admin",
  };
}

class AccessError extends Error { }

const text = (v: unknown) => ({ content: [{ type: "text", text: typeof v === "string" ? v : JSON.stringify(v, null, 2) }] });
const str = (v: unknown, max = 100) => (typeof v === "string" ? v.trim().slice(0, max) : "");
const iso = (d: Date | null | undefined) => (d ? d.toISOString() : null);

type Tool = {
  name: string;
  description: string;
  write?: boolean;
  inputSchema: Record<string, unknown>;
  run: (ctx: Ctx, args: Record<string, unknown>) => Promise<unknown>;
};

const obj = (properties: Record<string, unknown> = {}, required: string[] = []) => ({ type: "object", properties, required, additionalProperties: false });

const ROLES: OrgRole[] = ["owner", "admin", "member"];
const asRole = (v: unknown): OrgRole | null => (ROLES.includes(v as OrgRole) ? (v as OrgRole) : null);
const appUrl = () => (process.env.BETTER_AUTH_URL?.trim() || process.env.APP_URL?.trim() || "http://localhost:3000").replace(/\/+$/, "");

/** Lead fields as tool input properties (all strings). */
const LEAD_PROPS = Object.fromEntries(LEAD_FIELDS.map((f) => [f.key, { type: "string", description: f.key === "notes" ? "Up to 2,000 characters" : f.label }]));

/** Cleans a lead field the same way the web form does: trimmed, capped, empty becomes null. */
const leadValue = (key: string, v: unknown): string | null => {
  if (typeof v !== "string") return null;
  return v.replace(/\0/g, "").trim().slice(0, key === "notes" ? 2000 : 200) || null;
};

/** Builds a full LeadInput: fields given in args win, the rest come from base (or null). */
function leadInput(args: Record<string, unknown>, base?: LeadRecord): LeadInput {
  const out: Record<string, string | null> = {};
  for (const { key } of LEAD_FIELDS) out[key] = key in args ? leadValue(key, args[key]) : ((base?.[key] as string | null | undefined) ?? null);
  return { ...(out as Omit<LeadInput, "email">), email: (out.email ?? "").toLowerCase() };
}

const badLeadEmail = (email: string) =>
  !email ? "Add an email address." : !isEmail(email) || email.length > 254 ? "That email address doesn't look right. It should look like priya@acme.com." : null;

const leadOut = (l: LeadRecord) => ({
  id: l.id, email: l.email, name: l.name, company: l.company, companyId: l.companyId ?? null, title: l.title, phone: l.phone, website: l.website, linkedin: l.linkedin,
  city: l.city, country: l.country, industry: l.industry, source: l.source, tags: l.tags, notes: l.notes,
  state: l.state, stage: l.stage, dealValue: l.dealValue, createdAt: iso(l.createdAt), contactedAt: iso(l.contactedAt),
  verified: Boolean(l.verifiedAt), verifiedAt: iso(l.verifiedAt),
});

/** Most leads create_leads takes in one call; each is saved separately, so keep the request short. */
const MAX_BULK_LEADS = 100;

const COMPANY_ID_PROP = { company_id: { type: "string", description: "Link to an existing company by id (from list_companies). Wins over company; its name is used." } };
const COMPANY_PROPS = Object.fromEntries(COMPANY_FIELDS.map((f) => [f.key, { type: "string", description: f.label }]));

const companyOut = (c: CompanyRecord) => ({
  id: c.id, name: c.name, domain: c.domain, website: c.website, industry: c.industry, size: c.size, phone: c.phone,
  linkedin: c.linkedin, city: c.city, country: c.country, notes: c.notes, createdAt: iso(c.createdAt), updatedAt: iso(c.updatedAt),
});

/** When company_id is given, swaps it for the company's name (the lead repository links by name). */
async function withCompany(ctx: Ctx, a: Record<string, unknown>): Promise<Record<string, unknown> | string> {
  const { company_id, ...rest } = a;
  if (company_id === undefined || company_id === null || company_id === "") return rest;
  const c = await (await service(CompanyService)).find(ctx, str(company_id, 80));
  return c ? { ...rest, company: c.name } : "That company wasn't found. Look it up with list_companies.";
}

const OUTREACH_PROPS = {
  voice: { type: "string", enum: ["founder_to_founder", "industry_peer"], description: "Default: founder to founder for founders, industry peer for operations heads." },
  neovation_confirmed: { type: "array", items: { type: "string", enum: PROBLEM_KEYS }, description: "Problems the sender confirmed were a real part of the Neovation build. Only then is the stronger 'we built' wording used." },
};

function outreachOpts(a: Record<string, unknown>): MapOptions | string {
  const opts: MapOptions = {};
  if (a.voice !== undefined) {
    if (!isVoice(a.voice)) return "voice must be founder_to_founder or industry_peer.";
    opts.voice = a.voice;
  }
  const sourcedText = (text: unknown, source: unknown, what: string) => {
    if (text === undefined || text === "") return undefined;
    const t = str(text, 200);
    const s = str(source, 500);
    if (!/^https?:\/\/\S+\.\S+/.test(s)) return `${what} needs a source link (http or https). Never use an unsourced fact (§6).`;
    return { text: t, sourceUrl: s };
  };
  const fact = sourcedText(a.fact, a.fact_source, "fact");
  if (typeof fact === "string") return fact;
  if (fact) opts.fact = fact;
  const term = sourcedText(a.own_term, a.own_term_source, "own_term");
  if (typeof term === "string") return term;
  if (term) opts.ownTerm = term;
  if (a.neovation_confirmed !== undefined) {
    if (!Array.isArray(a.neovation_confirmed) || !a.neovation_confirmed.every(isProblem)) return `neovation_confirmed must list problems: ${PROBLEM_KEYS.join(", ")}.`;
    opts.neovationConfirmed = a.neovation_confirmed;
  }
  return opts;
}

/** Subject and body passed to create_email / update_email; left out when not given. */
const emailChanges = (a: Record<string, unknown>): { subject?: string; body?: string } => ({
  ...(typeof a.subject === "string" ? { subject: a.subject } : {}),
  ...(typeof a.body === "string" ? { body: a.body } : {}),
});

const managersOnly = "Only owners and admins can manage users. The MCP account (MCP_USER_EMAIL) is a member.";

const TOOLS: Tool[] = [
  {
    name: "overview",
    description: "Quick snapshot: who you are, your emails (sent/drafts/to leads), lead list counts and how many follow-ups are due.",
    inputSchema: obj(),
    run: async (ctx) => {
      const [mine, leads, due] = await Promise.all([
        (await service(EmailService)).results(ctx, ctx.userId, "all", "", 0),
        (await service(LeadService)).page(ctx, readLeadFilters({})),
        (await service(FollowUpService)).due(ctx, { limit: 50 }),
      ]);
      return {
        you: ctx.userName,
        role: ctx.orgRole,
        emails: mine?.totals,
        leads: leads.counts,
        followUpsDue: due.length,
      };
    },
  },
  {
    name: "due_follow_ups",
    description: "Your follow-up reminders that are due now: who to write to again, the subject, and when it was due.",
    inputSchema: obj(),
    run: async (ctx) => (await service(FollowUpService)).due(ctx, { limit: 50 }),
  },
  {
    name: "search_leads",
    description: "Search the shared lead list. Each lead says whether it is open, held (someone is emailing them) or contacted.",
    inputSchema: obj({
      query: { type: "string", description: "Name, email or company" },
      show: { type: "string", enum: LEAD_TABS.map((t) => t.key), description: "Which leads to show (default all)" },
      page: { type: "number", description: "Page number, starting at 1" },
    }),
    run: async (ctx, a) => {
      const filters = readLeadFilters({ q: str(a.query), show: str(a.show, 20), page: String(Number(a.page) || 1) });
      const p = await (await service(LeadService)).page(ctx, filters);
      return {
        matching: p.matching,
        page: filters.page,
        leads: p.rows.map((l) => ({
          id: l.id, email: l.email, name: l.name, company: l.company, title: l.title, phone: l.phone,
          city: l.city, country: l.country, state: l.state, activities: l.activities, stage: l.stage, dealValue: l.dealValue, closeOn: l.closeOn, heldBy: l.heldByName,
          contactedAt: iso(l.contactedAt), notes: l.notes,
        })),
      };
    },
  },
  {
    name: "my_emails",
    description:
      "Emails logged from Gmail: totals and the latest ones. Owners/admins can pass person_name to see a teammate's.",
    inputSchema: obj({
      status: { type: "string", enum: ["all", "sent", "draft"] },
      search: { type: "string", description: "Recipient name or email" },
      limit: { type: "number", description: "How many (max 50, default 20)" },
      person_name: { type: "string", description: "Teammate (admins only)" },
    }),
    run: async (ctx, a) => {
      const svc = await service(EmailService);
      let ownerId = ctx.userId;
      const who = str(a.person_name).toLowerCase();
      if (who) {
        const hit = (await svc.teammates(ctx)).find((t) => t.name.toLowerCase().includes(who));
        if (!hit) return "No teammate with that name (only owners and admins can look at teammates).";
        ownerId = hit.id;
      }
      const status = (["all", "sent", "draft"].includes(str(a.status)) ? str(a.status) : "all") as ResultsFilter;
      const limit = Math.min(50, Math.max(1, Number(a.limit) || 20));
      const r = await svc.results(ctx, ownerId, status, str(a.search), limit);
      if (!r) return "Not allowed.";
      return {
        totals: r.totals,
        emails: r.rows.map((e) => ({
          id: e.id, to: e.recipientEmail, name: e.recipientName, subject: e.label, status: e.status,
          sentAt: iso(e.sentAt), forLead: e.forLead, followUpStep: e.step,
        })),
      };
    },
  },
  {
    name: "leaderboard",
    description: "The team league: points, emails sent and leads contacted per person, for the last N days (default 7, 0 = all time).",
    inputSchema: obj({ days: { type: "number", description: "7, 30, or 0 for all time" } }),
    run: async (ctx, a) => {
      const days = a.days === 0 ? null : Math.min(365, Math.max(1, Number(a.days) || 7));
      const v = await (await service(GameService)).leaderboardView(ctx, { days });
      return {
        yourLevel: v.myLevel,
        toPass: v.pass,
        rows: v.rows.map((r) => ({ position: r.position, name: r.name, points: r.points, sent: r.sent, leadEmails: r.leadEmails, level: r.level })),
      };
    },
  },
  {
    name: "team",
    description: "Active people in the organization and their roles (owners and admins only).",
    inputSchema: obj(),
    run: async (ctx) => {
      if (ctx.role !== "admin") return "Only owners and admins can see the team.";
      return (await service(EmailService)).teammates(ctx);
    },
  },
  {
    name: "digest",
    description: "This morning's digest: your follow-ups due, leads that have gone quiet (no reply after 7 days) and how yesterday's league went.",
    inputSchema: obj(),
    run: async (ctx) => {
      const org = await (await getRepositories()).organizations.findById(ctx.orgId);
      const extra = await (await service(DigestService)).extras(ctx.orgId, org?.timezone ?? "UTC");
      return {
        followUpsDue: await (await service(FollowUpService)).due(ctx, { limit: 50 }),
        goneQuiet: extra.cold,
        yesterday: extra.yesterday,
      };
    },
  },
  {
    name: "pipeline",
    description: "The pipeline: how many contacted leads are at each stage (replied, interested, meeting) and what they are worth, plus what was won this month.",
    inputSchema: obj(),
    run: async (ctx) => (await service(LeadService)).pipeline(ctx),
  },
  {
    name: "set_lead_deal",
    description: "Set what a contacted lead's deal is worth (whole rupees) and the day it should close (YYYY-MM-DD). Leave a field out or empty to clear it. Only the person who contacted the lead, or an owner/admin.",
    write: true,
    inputSchema: obj({ lead_id: { type: "string" }, value: { type: "number" }, close_on: { type: "string", description: "YYYY-MM-DD" } }, ["lead_id"]),
    run: async (ctx, a) => {
      const r = await (await service(LeadService)).setDeal(ctx, str(a.lead_id, 80), { value: a.value, closeOn: a.close_on });
      return { saved: "Deal saved.", missing: "That lead wasn't found.", denied: "Only the person who contacted this lead, or an owner/admin, can change its deal.", not_contacted: "This lead hasn't been contacted yet.", bad_value: "The value must be a number from 0 up.", bad_date: "The date must look like 2026-12-31." }[r];
    },
  },
  {
    name: "list_templates",
    description: "The team's saved email templates (subject and text with merge fields like {{first_name}}). type says where in a lead's sequence each is meant to go: initiate, follow-up-1, follow-up-2, follow-up-3 or close.",
    inputSchema: obj(),
    run: async (ctx) => (await (await service(TemplateService)).list(ctx)).map((t) => ({ id: t.id, name: t.name, type: t.type, subject: t.subject, body: t.body })),
  },
  {
    name: "fill_template",
    description: "Fills a saved template in for one lead (their name, company, city) and your name, with your hardcoded signature to end it, as a preview. It saves and sends nothing: to write an email to a lead from a template, use create_email.",
    inputSchema: obj({ template_id: { type: "string" }, lead_id: { type: "string" } }, ["template_id", "lead_id"]),
    run: async (ctx, a) => {
      const filled = await (await service(TemplateService)).fill(ctx, str(a.template_id, 80), { leadId: str(a.lead_id, 80) });
      if (!filled) return "That template or lead wasn't found.";
      const me = await (await getRepositories()).users.findById(ctx.userId);
      const sig = signatureFor(me?.email, me?.name ?? ctx.userName);
      return { ...filled, signature: sig ? { ...signatureOut(sig)!, html: signatureHtml(sig) } : NO_SIGNATURE(ctx.userName) };
    },
  },
  {
    name: "mark_follow_up_done",
    description: "Finish a follow-up reminder (no follow-up needed). Use the id from due_follow_ups.",
    write: true,
    inputSchema: obj({ email_id: { type: "string" } }, ["email_id"]),
    run: async (ctx, a) => ((await (await service(FollowUpService)).done(ctx, str(a.email_id, 80))) ? "Done. That reminder is cleared." : "Nothing changed: it isn't one of your reminders, or it was already done."),
  },
  {
    name: "snooze_follow_up",
    description: "Push a follow-up reminder back by 1 or 3 days from now. Use the id from due_follow_ups.",
    write: true,
    inputSchema: obj({ email_id: { type: "string" }, days: { type: "number", enum: [1, 3] } }, ["email_id", "days"]),
    run: async (ctx, a) => ((await (await service(FollowUpService)).snooze(ctx, str(a.email_id, 80), Number(a.days))) ? `Snoozed for ${Number(a.days)} day(s).` : "Nothing changed: days must be 1 or 3, and it must be one of your reminders."),
  },
  {
    name: "mark_replied",
    description: "Say that someone replied to an email you sent. Ends the follow-up reminders for that chain and moves the lead to Replied. Use an email id (from my_emails or due_follow_ups).",
    write: true,
    inputSchema: obj({ email_id: { type: "string" } }, ["email_id"]),
    run: async (ctx, a) => ((await (await service(EmailService)).markReplied(ctx, str(a.email_id, 80))) ? "Marked as replied. Reminders for that chain are off." : "Nothing changed: that email isn't yours, or it isn't marked sent."),
  },
  {
    name: "set_lead_stage",
    description: `Move a contacted lead along: ${LEAD_STAGES.join(", ")}, or "none" to clear it. Only the person who contacted the lead, or an owner/admin, can do this.`,
    write: true,
    inputSchema: obj({ lead_id: { type: "string" }, stage: { type: "string", enum: [...LEAD_STAGES, "none"] } }, ["lead_id", "stage"]),
    run: async (ctx, a) => {
      const stage = str(a.stage, 20);
      if (stage !== "none" && !isLeadStage(stage)) return "Unknown stage.";
      const r = await (await service(LeadService)).setStage(ctx, str(a.lead_id, 80), stage === "none" ? null : stage);
      return { saved: "Done.", missing: "That lead wasn't found.", denied: "Only the person who contacted this lead, or an owner/admin, can change its stage.", not_contacted: "This lead hasn't been contacted yet." }[r];
    },
  },
  {
    name: "add_lead_note",
    description: "Add a line to a lead's notes. It is stamped with today's date and your name.",
    write: true,
    inputSchema: obj({ lead_id: { type: "string" }, note: { type: "string", description: "Up to 1,000 characters" } }, ["lead_id", "note"]),
    run: async (ctx, a) => {
      const r = await (await service(LeadService)).addNote(ctx, str(a.lead_id, 80), typeof a.note === "string" ? a.note : "");
      return { saved: "Note added.", missing: "That lead wasn't found.", empty: "The note is empty.", too_long: "That note is too long (or the lead's notes are full)." }[r];
    },
  },
  {
    name: "log_interaction",
    description: `Note down a touchpoint with a lead that wasn't an email (${INTERACTION_CHANNELS.join(", ")}), e.g. a LinkedIn message or a call. Optionally say which day (YYYY-MM-DD, the team's calendar).`,
    write: true,
    inputSchema: obj({ lead_id: { type: "string" }, channel: { type: "string", enum: [...INTERACTION_CHANNELS] }, note: { type: "string", description: "Up to 1,000 characters" }, on: { type: "string", description: "YYYY-MM-DD, default today" }, remind_on: { type: "string", description: "YYYY-MM-DD: remind me to follow up on this day" }, request_id: { type: "string", description: "Optional: a unique id (8 to 100 letters, digits, - or _) for this touchpoint. Sending the same id again does not log it twice." } }, ["lead_id", "channel", "note"]),
    run: async (ctx, a) => {
      const r = await (await service(InteractionService)).log(ctx, str(a.lead_id, 80), { channel: a.channel, note: a.note, on: a.on, remindOn: a.remind_on, requestId: a.request_id });
      return { saved: "Logged.", missing: "That lead wasn't found.", bad_channel: "Unknown kind of touchpoint.", empty: "The note is empty.", too_long: "That note is too long.", bad_date: "That date isn't valid, or it is in the future.", bad_reminder: "The reminder day must be from today to a year ahead." }[r];
    },
  },
  {
    name: "lead_interactions",
    description: "The recent touchpoints (LinkedIn, calls, chats, ...) logged on one lead, newest first.",
    inputSchema: obj({ lead_id: { type: "string" } }, ["lead_id"]),
    run: async (ctx, a) => (await (await service(InteractionService)).list(ctx, str(a.lead_id, 80))).map((i) => ({ channel: i.channel, note: i.note, by: i.userName, at: i.happenedAt.toISOString(), followUpOn: i.remindAt?.toISOString().slice(0, 10) ?? null, followUpDone: i.reminderDone })),
  },
  {
    name: "due_touchpoint_reminders",
    description: "Reminders you set on LinkedIn messages, calls and chats that are due now. Use the id with finish_touchpoint_reminder.",
    inputSchema: obj(),
    run: async (ctx) => (await service(InteractionService)).dueReminders(ctx),
  },
  {
    name: "finish_touchpoint_reminder",
    description: "Finish a touchpoint reminder (done), or push it back 1 or 3 days with snooze_days.",
    write: true,
    inputSchema: obj({ id: { type: "string" }, snooze_days: { type: "number", enum: [1, 3] } }, ["id"]),
    run: async (ctx, a) => {
      const svc = await service(InteractionService);
      const ok = a.snooze_days ? await svc.snoozeReminder(ctx, str(a.id, 80), Number(a.snooze_days)) : await svc.finishReminder(ctx, str(a.id, 80));
      return ok ? (a.snooze_days ? "Snoozed." : "Done.") : "Nothing changed: it isn't one of your reminders.";
    },
  },
  {
    name: "campaigns",
    description: "The team's campaigns with progress against each target (emails, LinkedIn, calls, ...) and who did what.",
    inputSchema: obj(),
    run: async (ctx) =>
      (await (await service(CampaignService)).progress(ctx)).map((p) => ({ name: p.campaign.name, state: p.state, from: p.campaign.startsOn, to: p.campaign.endsOn, tag: p.campaign.tag, daysLeft: p.daysLeft, targets: p.targets.map((t) => `${t.label}: ${t.done}/${t.target}`), people: p.people.map((x) => `${x.name}: ${x.total}`), metrics: (p.metrics ?? []).map((m) => ({ name: m.metric.name, latest: m.latest, changeToday: m.changeToday, growth: m.growth, target: m.metric.target })) })),
  },
  {
    name: "claim_lead",
    description: "Hold an open lead for yourself (the same as Lock for me on the website), so nobody else emails them.",
    write: true,
    inputSchema: obj({ lead_id: { type: "string" } }, ["lead_id"]),
    run: async (ctx, a) => ((await (await service(LeadService)).lock(ctx, str(a.lead_id, 80))) ? "Held for you. It frees up if you don't email them within 2 days." : "Couldn't claim it: someone already has it, it was contacted, or it isn't there."),
  },

  // ---------- Leads: get / create / update ----------
  {
    name: "get_lead",
    description: "One lead by id, with every field. Find ids with search_leads.",
    inputSchema: obj({ lead_id: { type: "string" } }, ["lead_id"]),
    run: async (ctx, a) => {
      const lead = await (await service(LeadService)).find(ctx, str(a.lead_id, 80));
      return lead ? leadOut(lead) : "That lead wasn't found.";
    },
  },
  {
    name: "create_lead",
    description: "Add a lead to the organization's shared lead list. email is required; every other field is optional. The lead is linked to the company named in company (created if new), or to company_id. Returns the new lead.",
    write: true,
    inputSchema: obj({ ...LEAD_PROPS, ...COMPANY_ID_PROP }, ["email"]),
    run: async (ctx, raw) => {
      const a = await withCompany(ctx, raw);
      if (typeof a === "string") return a;
      const input = leadInput(a);
      const bad = badLeadEmail(input.email);
      if (bad) return bad;
      const svc = await service(LeadService);
      const res = await svc.create(ctx, input);
      if (res.result === "taken") return "That email is already in your organization's lead list.";
      const lead = await svc.find(ctx, res.id);
      return { created: true, lead: lead ? leadOut(lead) : { id: res.id } };
    },
  },
  {
    name: "create_leads",
    description: `Add up to ${MAX_BULK_LEADS} leads in one call, each with the same fields as create_lead (email required). Each lead is saved on its own: a bad email or one already in the list is skipped and reported, the rest are still added. If the plan's lead limit is reached, the remaining leads are reported as not added. Returns the created leads (id, email, name, company) plus what was skipped and why.`,
    write: true,
    inputSchema: obj({
      leads: { type: "array", minItems: 1, maxItems: MAX_BULK_LEADS, items: obj({ ...LEAD_PROPS, ...COMPANY_ID_PROP }, ["email"]) },
    }, ["leads"]),
    run: async (ctx, a) => {
      if (!Array.isArray(a.leads) || !a.leads.length) return "Pass leads: a list of leads, each with at least an email.";
      if (a.leads.length > MAX_BULK_LEADS) return `At most ${MAX_BULK_LEADS} leads per call. Split the list and call again.`;
      const svc = await service(LeadService);
      const created: { index: number; id: string; email: string; name: string | null; company: string | null }[] = [];
      const skipped: { index: number; email: string; reason: string }[] = [];
      const seen = new Set<string>();
      let limitHit: string | null = null;
      for (const [index, item] of a.leads.entries()) {
        const raw = item && typeof item === "object" && !Array.isArray(item) ? (item as Record<string, unknown>) : {};
        const rawEmail = typeof raw.email === "string" ? raw.email.trim().toLowerCase() : "";
        if (limitHit) {
          skipped.push({ index, email: rawEmail, reason: "Not added: the plan's lead limit was reached." });
          continue;
        }
        const withCo = await withCompany(ctx, raw);
        if (typeof withCo === "string") {
          skipped.push({ index, email: rawEmail, reason: withCo });
          continue;
        }
        const input = leadInput(withCo);
        const bad = badLeadEmail(input.email);
        if (bad) {
          skipped.push({ index, email: input.email, reason: bad });
          continue;
        }
        if (seen.has(input.email)) {
          skipped.push({ index, email: input.email, reason: "This email appears earlier in the same list." });
          continue;
        }
        seen.add(input.email);
        try {
          const res = await svc.create(ctx, input);
          if (res.result === "taken") skipped.push({ index, email: input.email, reason: "Already in your organization's lead list." });
          else created.push({ index, id: res.id, email: input.email, name: input.name, company: input.company });
        } catch (e) {
          if (!(e instanceof PlanLimitError)) throw e;
          limitHit = e.message;
          skipped.push({ index, email: input.email, reason: "Not added: the plan's lead limit was reached." });
        }
      }
      return { added: created.length, skipped: skipped.length, ...(limitHit ? { limit: limitHit } : {}), created, skippedLeads: skipped };
    },
  },
  {
    name: "update_lead",
    description: "Change a lead's details. Only the fields you pass change; pass an empty string to clear a field. Changing company (or company_id) re-links the lead to that company, creating it if new. The email can only change while the lead is still open.",
    write: true,
    inputSchema: obj({ lead_id: { type: "string" }, ...LEAD_PROPS, ...COMPANY_ID_PROP }, ["lead_id"]),
    run: async (ctx, raw) => {
      const a = await withCompany(ctx, raw);
      if (typeof a === "string") return a;
      const svc = await service(LeadService);
      const id = str(a.lead_id, 80);
      const current = await svc.find(ctx, id);
      if (!current) return "That lead wasn't found.";
      const { lead_id: _skip, ...fields } = a;
      if (!Object.keys(fields).length) return "Nothing to change: pass at least one field.";
      const input = leadInput(fields, current);
      const bad = badLeadEmail(input.email);
      if (bad) return bad;
      const r = await svc.update(ctx, id, input);
      if (r !== "saved") {
        return { taken: "That email is already in your organization's lead list.", locked: "The email can only change while the lead is open. The other details can still be edited.", missing: "That lead wasn't found." }[r];
      }
      const lead = await svc.find(ctx, id);
      return { updated: true, lead: lead ? leadOut(lead) : { id } };
    },
  },

  {
    name: "set_lead_verified",
    description: "Mark a lead verified by user (or clear it). A verified lead skips the outreach profile rules (missing details, staff size, industry, region, role, services) and goes to the sending agent even when incomplete. Do-not-contact tags, leads held by a teammate, replies and the email sequence still apply. Only set this when the user asks.",
    write: true,
    inputSchema: obj({ lead_id: { type: "string" }, verified: { type: "boolean" } }, ["lead_id", "verified"]),
    run: async (ctx, a) => {
      if (typeof a.verified !== "boolean") return "verified must be true or false.";
      const svc = await service(LeadService);
      const id = str(a.lead_id, 80);
      if (!(await svc.setVerified(ctx, id, a.verified))) return "That lead wasn't found.";
      return { saved: true, ...(await (await service(OutreachService)).profileStatus(ctx, id)) };
    },
  },

  // ---------- Companies: get / create / update ----------
  {
    name: "list_companies",
    description: "The organization's companies with how many leads each has, 50 per page, A to Z. Search by name or domain.",
    inputSchema: obj({ query: { type: "string", description: "Name or domain" }, page: { type: "number", description: "Page number, starting at 1" } }),
    run: async (ctx, a) => {
      const r = await (await service(CompanyService)).list(ctx, { q: str(a.query), page: Number(a.page) || 1 });
      return { total: r.total, page: r.page, companies: r.rows.map((c) => ({ ...companyOut(c), leads: c.leads })) };
    },
  },
  {
    name: "get_company",
    description: "One company by id, with its services (and where each was seen) and its leads (newest first, up to lead_limit, default 50).",
    inputSchema: obj({ company_id: { type: "string" }, lead_limit: { type: "number", description: "1 to 200" } }, ["company_id"]),
    run: async (ctx, a) => {
      const d = await (await service(CompanyService)).detail(ctx, str(a.company_id, 80), Number(a.lead_limit) || 50);
      if (!d) return "That company wasn't found.";
      const services = await (await service(OutreachService)).companyServices(ctx, d.company.id);
      return { ...companyOut(d.company), services, leadCount: d.leads.total, leads: d.leads.rows.map(leadOut) };
    },
  },
  {
    name: "create_company",
    description: "Add a company. name is required and must be new in the organization; so must domain. If no domain is given it is taken from website. Leads whose company text matches the name are linked the next time they are saved.",
    write: true,
    inputSchema: obj(COMPANY_PROPS, ["name"]),
    run: async (ctx, a) => {
      const r = await (await service(CompanyService)).create(ctx, a);
      return r.ok ? { created: true, company: companyOut(r.company) } : r.error;
    },
  },
  {
    name: "update_company",
    description: "Change a company. Only the fields you pass change; pass an empty string to clear one (not name). Renaming it also renames the company on all its leads.",
    write: true,
    inputSchema: obj({ company_id: { type: "string" }, ...COMPANY_PROPS }, ["company_id"]),
    run: async (ctx, a) => {
      const { company_id, ...fields } = a;
      const r = await (await service(CompanyService)).update(ctx, str(company_id, 80), fields);
      return r.ok ? { updated: true, company: companyOut(r.company) } : r.error;
    },
  },

  // ---------- Company services (many-to-many) ----------
  {
    name: "list_services",
    description: "The catalogue of real-world medcom agency services (congress work, advisory boards, publication planning, ...). Each names the outreach problems it points to.",
    inputSchema: obj(),
    run: async () => (await (await service(OutreachService)).catalog()).map((s) => ({ id: s.id, name: s.name, category: s.category, phrase: s.phrase, problems: s.problems, description: s.description })),
  },
  {
    name: "set_company_services",
    description: "Say which services a company offers. add: [{service_id, source_url, evidence}] (adds or updates); remove: [service_id]. source_url (the page that lists the service) is optional.",
    write: true,
    inputSchema: obj({
      company_id: { type: "string" },
      add: { type: "array", items: { type: "object", properties: { service_id: { type: "string" }, source_url: { type: "string" }, evidence: { type: "string", description: "Short quote or note, up to 300 characters" } }, required: ["service_id"], additionalProperties: false } },
      remove: { type: "array", items: { type: "string" } },
    }, ["company_id"]),
    run: async (ctx, a) => {
      const add = Array.isArray(a.add) ? (a.add as Record<string, unknown>[]).map((x) => ({ serviceId: str(x?.service_id, 60), sourceUrl: typeof x?.source_url === "string" ? x.source_url : null, evidence: typeof x?.evidence === "string" ? x.evidence : null })) : [];
      const remove = Array.isArray(a.remove) ? a.remove.map((x) => str(x, 60)).filter(Boolean) : [];
      if (!add.length && !remove.length) return "Nothing to change: pass add and/or remove.";
      return { services: await (await service(OutreachService)).setCompanyServices(ctx, str(a.company_id, 80), add, remove) };
    },
  },

  // ---------- Profile agent: fills in lead and company details. Never writes emails. ----------
  {
    name: "get_research_batch",
    description:
      "For the profile agent. Returns up to `limit` leads whose profile is incomplete, each with its lead and company details, its services and `missing` (exactly which fields still need research and why). Complete, closed and waiting leads are not returned, and nothing about emails is. The service catalogue and what a complete profile needs are included once. Research each lead, then save_lead_profile. Pass nextCursor back for the next batch.",
    inputSchema: obj({
      limit: { type: "number", description: "Leads to return, 1 to 50 (default 20)" },
      cursor: { type: "string", description: "nextCursor from the previous batch" },
    }),
    run: async (ctx, a) => (await service(OutreachService)).researchBatch(ctx, { limit: Number(a.limit) || 20, cursor: typeof a.cursor === "string" ? a.cursor : null }),
  },
  {
    name: "save_lead_profile",
    description:
      "For the profile agent. Saves what research found about one lead in one call: lead fields, company fields (creating and linking the company from company.name when the lead has none) and services with their source pages. Only fields you pass change. Returns the profile's status: complete, or what is still missing.",
    write: true,
    inputSchema: obj({
      lead_id: { type: "string" },
      lead: { type: "object", properties: Object.fromEntries(Object.entries(LEAD_PROPS).filter(([k]) => !["email", "company"].includes(k))), additionalProperties: false },
      company: { type: "object", properties: COMPANY_PROPS, additionalProperties: false, description: "The lead's company. name links a lead that has none (or renames the linked one)." },
      services: {
        type: "array",
        description: "Services the company offers, from the catalogue in get_research_batch. Adds or updates; nothing is removed.",
        items: { type: "object", properties: { service_id: { type: "string" }, source_url: { type: "string", description: "The page that lists the service. Optional." }, evidence: { type: "string", description: "Short quote or note, up to 300 characters" } }, required: ["service_id"], additionalProperties: false },
      },
    }, ["lead_id"]),
    run: async (ctx, a) => {
      const id = str(a.lead_id, 80);
      const leads = await service(LeadService);
      const current = await leads.find(ctx, id);
      if (!current) return "That lead wasn't found.";
      const leadFields = a.lead && typeof a.lead === "object" ? { ...(a.lead as Record<string, unknown>) } : {};
      const companyFields = a.company && typeof a.company === "object" ? { ...(a.company as Record<string, unknown>) } : {};
      const services = Array.isArray(a.services) ? (a.services as Record<string, unknown>[]) : [];
      if (!Object.keys(leadFields).length && !Object.keys(companyFields).length && !services.length) return "Nothing to save: pass lead, company and/or services.";
      const add = services.map((x) => ({ serviceId: str(x?.service_id, 60), sourceUrl: typeof x?.source_url === "string" && x.source_url.trim() ? x.source_url : null, evidence: typeof x?.evidence === "string" ? x.evidence : null }));
      delete leadFields.email;
      delete leadFields.company;
      const companies = await service(CompanyService);

      // A lead with no company is linked by name; the lead repository creates the company if it's new.
      const newName = typeof companyFields.name === "string" ? companyFields.name.trim() : "";
      const linkByName = !current.companyId && newName;
      if (Object.keys(leadFields).length || linkByName) {
        const r = await leads.update(ctx, id, leadInput({ ...leadFields, ...(linkByName ? { company: newName } : {}) }, current));
        if (r !== "saved") return { missing: "That lead wasn't found.", taken: "That email is already in your organization's lead list.", locked: "The lead's email can't change once it's been contacted." }[r];
      }
      const lead = (await leads.find(ctx, id))!;
      if (!lead.companyId && (Object.keys(companyFields).length || services.length)) return "The lead has no company: pass company.name to link one.";
      const rest = linkByName ? Object.fromEntries(Object.entries(companyFields).filter(([k]) => k !== "name")) : companyFields;
      if (Object.keys(rest).length) {
        const r = await companies.update(ctx, lead.companyId!, rest);
        if (!r.ok) return `Lead saved, company not: ${r.error}`;
      }
      const outreach = await service(OutreachService);
      if (add.length) await outreach.setCompanyServices(ctx, lead.companyId!, add, []);
      return { saved: true, ...(await outreach.profileStatus(ctx, id)) };
    },
  },

  // ---------- Sending agent: writes emails for complete, due leads. Never changes profiles. ----------
  {
    name: "get_outreach_batch",
    description:
      "For the sending agent. Everything needed to write outreach emails, in one call. Returns up to `limit` leads that are complete and due for their next email; leads still being researched, blocked, replied, held by a teammate or not yet due are never returned. Each lead comes with its lead and company details, services (with sources where known), role (founder/MD/CEO or operations head/COO: what they care about, what to avoid, voice), `templateTypes` (which template types fit its next email) and `email`: which email is next, greeting, sign-off, thread subject, spelling, word limit and the role-relevant problems with their sourced facts, as context. The team's saved templates are included once; emails are only ever written from them with create_email. Pass nextCursor back for the next batch.",
    inputSchema: obj({
      sender_title: { type: "string", description: "Only when you have no hardcoded signature: your job title for it, e.g. 'Co-founder'. Never invented." },
      limit: { type: "number", description: "Leads to return, 1 to 50 (default 20)" },
      cursor: { type: "string", description: "nextCursor from the previous batch" },
      step: { type: "number", enum: [1, 2, 3], description: "Only leads whose next email is this one" },
      ...OUTREACH_PROPS,
    }),
    run: async (ctx, a) => {
      const opts = outreachOpts(a);
      if (typeof opts === "string") return opts;
      if (opts.fact || opts.ownTerm) return "fact and own_term belong to one lead, not to the batch.";
      const step = a.step === undefined ? null : Number(a.step);
      if (step !== null && ![1, 2, 3].includes(step)) return "step must be 1, 2 or 3.";
      return (await service(OutreachService)).batch(ctx, { limit: Number(a.limit) || 20, cursor: typeof a.cursor === "string" ? a.cursor : null, step: step as Step | null, senderTitle: str(a.sender_title, 80), opts });
    },
  },
  {
    name: "check_outreach_email",
    description: "Run the rulebook checks on an email that was edited by hand. Returns each check, pass or fail, with why.",
    inputSchema: obj({
      step: { type: "number", enum: [1, 2, 3] },
      subject: { type: "string", description: "Email 1's subject; leave out for 2 and 3" },
      email: { type: "string", description: "The whole email: greeting, body, sign-off and signature" },
      first_name: { type: "string", description: "The lead's first name" },
      company: { type: "string", description: "The company's name" },
      sender_first_name: { type: "string" },
      spelling: { type: "string", enum: ["british", "us"] },
      sources: { type: "array", items: { type: "string" }, description: "Source links for the facts it uses" },
    }, ["step", "email", "first_name", "company", "sender_first_name"]),
    run: async (_ctx, a) => {
      const step = Number(a.step);
      if (![1, 2, 3].includes(step)) return "step must be 1, 2 or 3.";
      return (await service(OutreachService)).check({
        step: step as Step, subject: a.subject === undefined ? null : str(a.subject, 200), email: typeof a.email === "string" ? a.email.slice(0, 5000) : "",
        firstName: str(a.first_name, 80), companyName: str(a.company, 200), senderFirstName: str(a.sender_first_name, 80),
        spelling: a.spelling === "british" || a.spelling === "us" ? (a.spelling as Spelling) : null,
        sources: Array.isArray(a.sources) ? a.sources.map((x) => str(x, 500)) : [],
      });
    },
  },
  // ---------- Emails to leads: read / create / update. Written from the team's saved templates, recorded as the app does ----------
  {
    name: "get_signature",
    description: "Your email signature (hardcoded per sender, rulebook §14): first name, full name, title, the plain-text block that ends every email, and `html`: the HTML signature with the company logo for HTML emails. placeholder: true means a stand-in until the real one is added. Never invent one.",
    inputSchema: obj(),
    run: async (ctx) => {
      const me = await (await getRepositories()).users.findById(ctx.userId);
      const sig = signatureFor(me?.email, me?.name ?? ctx.userName);
      return sig ? { ...signatureOut(sig)!, html: signatureHtml(sig) } : NO_SIGNATURE(ctx.userName);
    },
  },
  {
    name: "list_emails",
    description:
      "Emails to leads, newest first: drafts and sent ones. Each comes with the lead (email, name), company, template, author, type (initiate, follow-up, close), its place in the chain, subject, body, the author's signature, `email` (the full text to send) and `emailHtml`, and whether it is ready to send.",
    inputSchema: obj({
      lead_id: { type: "string", description: "Only emails to this lead" },
      status: { type: "string", enum: [...EMAIL_DRAFT_STATUSES], description: "draft (not yet sent) or sent. Default: both." },
      due: { type: "boolean", description: "true: only unsent emails whose scheduled time has come, soonest first." },
      limit: { type: "number", description: "1 to 50 (default 20)" },
    }),
    run: async (ctx, a) => {
      const status = a.status === undefined ? null : (EMAIL_DRAFT_STATUSES as readonly string[]).includes(a.status as string) ? (a.status as EmailDraftStatus) : undefined;
      if (status === undefined) return `status must be one of ${EMAIL_DRAFT_STATUSES.join(", ")}.`;
      return (await service(EmailDraftService)).forAgent(ctx, { leadId: a.lead_id === undefined ? null : str(a.lead_id, 80), status, due: a.due === true, limit: Number(a.limit) || 20 });
    },
  },
  {
    name: "get_email",
    description: "One email to a lead by id (from list_emails), with the lead, company, author's signature, the full `email` to send and `emailHtml`.",
    inputSchema: obj({ email_id: { type: "string" } }, ["email_id"]),
    run: async (ctx, a) => (await (await service(EmailDraftService)).oneForAgent(ctx, str(a.email_id, 80))) ?? "That email wasn't found.",
  },
  {
    name: "create_email",
    description:
      "Write an email to a lead, the same way a person does on the lead's page. Pass template_id (from list_templates or get_outreach_batch) to fill one of the team's saved templates for the lead; emails are only written from those templates. The template's type decides where it goes: initiate starts a chain, follow-up and close carry on from the lead's last sent email. subject and body replace the filled text if you tailor it; the body always ends with your signature. Without sent it is saved as a draft. Pass sent: true only once you have actually sent it to the lead: it is then recorded as sent, the lead is marked contacted and the follow-up reminder is set, as when someone marks an email sent in the app. If it isn't sent straight away, pass scheduled_time (ISO date and time, later than now) for when it is to go out; it stays a draft with no follow-up reminder until it is marked sent.",
    write: true,
    inputSchema: obj({
      lead_id: { type: "string" },
      template_id: { type: "string", description: "One of the team's saved templates." },
      type: { type: "string", enum: [...EMAIL_TYPES], description: "Only without template_id: initiate (default), follow-up or close." },
      subject: { type: "string", description: "One line. Replaces the template's filled subject." },
      body: { type: "string", description: "Replaces the template's filled text. Your signature is added at the end." },
      sent: { type: "boolean", description: "true: you already sent it; record it as sent." },
      scheduled_time: { type: "string", description: "When to send it, if not now: ISO 8601 with time zone, later than now, e.g. 2026-12-31T09:30:00Z. Not with sent." },
    }, ["lead_id"]),
    run: async (ctx, a) => {
      const templateId = str(a.template_id, 80) || null;
      if (a.type !== undefined && !(EMAIL_TYPES as readonly string[]).includes(a.type as string)) return `type must be one of ${EMAIL_TYPES.join(", ")}.`;
      if (templateId && a.type !== undefined) return "type comes from the template: leave it out when you pass template_id.";
      if (a.sent !== undefined && typeof a.sent !== "boolean") return "sent must be true or false.";
      const scheduled = a.scheduled_time === undefined || a.scheduled_time === null || a.scheduled_time === "" ? null : a.scheduled_time;
      if (scheduled !== null) {
        if (a.sent === true) return "Pass sent or scheduled_time, not both: a scheduled email hasn't been sent yet.";
        const when = parseSchedule(scheduled);
        if (typeof when === "string") return when;
      }
      const svc = await service(EmailDraftService);
      const created = await svc.create(ctx, str(a.lead_id, 80), templateId, { type: a.type as EmailType | undefined });
      if (!created.ok) return created.error;
      const changes = emailChanges(a);
      if (changes.subject !== undefined || changes.body !== undefined) {
        const r = await svc.edit(ctx, created.id, changes);
        if (!r.ok) return { created: true, id: created.id, error: `Saved as a draft, but the text wasn't changed: ${r.error}` };
      }
      if (scheduled !== null) {
        const r = await (await service(EmailService)).schedule(ctx, created.id, scheduled);
        if (!r.ok) return { created: true, id: created.id, error: `Saved as a draft, but not scheduled: ${r.error}` };
      }
      if (a.sent === true) {
        const r = await svc.markSent(ctx, created.id);
        if (!r.ok) return { created: true, id: created.id, error: `Saved as a draft, but not recorded as sent: ${r.error}` };
      }
      return { created: true, email: await svc.oneForAgent(ctx, created.id) };
    },
  },
  {
    name: "update_email",
    description:
      "Change an email to a lead (from list_emails or create_email). subject and body change an unsent draft; only what you pass changes, and the body keeps ending with its author's signature. status sent records that you sent it to the lead, as marking it sent in the app does: the lead is marked contacted, the follow-up reminder is set and for a follow-up the chain moves on. scheduled_time sets when an unsent email is to go out (ISO, later than now), or null clears it; a scheduled email has no follow-up reminder until it is marked sent. A sent email can't be changed. Only its author, or an owner/admin.",
    write: true,
    inputSchema: obj({
      email_id: { type: "string" },
      subject: { type: "string", description: "One line" },
      body: { type: "string" },
      status: { type: "string", enum: ["sent"], description: "sent: you have sent it." },
      scheduled_time: { type: ["string", "null"], description: "When to send it: ISO 8601 with time zone, later than now. null clears it." },
    }, ["email_id"]),
    run: async (ctx, a) => {
      const id = str(a.email_id, 80);
      if (a.status !== undefined && a.status !== "sent") return "status can only be sent.";
      const changes = emailChanges(a);
      const reschedule = a.scheduled_time !== undefined;
      if (changes.subject === undefined && changes.body === undefined && a.status === undefined && !reschedule) return "Nothing to change: pass subject, body, scheduled_time or status.";
      if (reschedule && a.status === "sent") return "Pass status sent or scheduled_time, not both.";
      if (reschedule && a.scheduled_time !== null && a.scheduled_time !== "") {
        const when = parseSchedule(a.scheduled_time);
        if (typeof when === "string") return when;
      }
      const svc = await service(EmailDraftService);
      if (changes.subject !== undefined || changes.body !== undefined) {
        const r = await svc.edit(ctx, id, changes);
        if (!r.ok) return r.error;
      }
      if (reschedule) {
        const r = await (await service(EmailService)).schedule(ctx, id, a.scheduled_time);
        if (!r.ok) return r.error;
      }
      if (a.status === "sent") {
        const r = await svc.markSent(ctx, id);
        if (!r.ok) return r.error;
      }
      return { updated: true, email: await svc.oneForAgent(ctx, id) };
    },
  },

  // ---------- Users: get / create / update (owners and admins) ----------
  {
    name: "list_users",
    description: "Everyone in the organization: user id, name, email, role, and whether they are active or paused. Owners and admins only.",
    inputSchema: obj({ query: { type: "string", description: "Optional: filter by name or email" } }),
    run: async (ctx, a) => {
      if (ctx.role !== "admin") return managersOnly;
      const q = str(a.query).toLowerCase();
      const members = await (await getRepositories()).members.list(ctx.orgId);
      return members
        .filter((m) => !q || m.name.toLowerCase().includes(q) || m.email.toLowerCase().includes(q))
        .map((m) => ({ id: m.userId, name: m.name, email: m.email, role: m.role, active: m.active, paused: m.paused, joinedAt: iso(m.joinedAt) }));
    },
  },
  {
    name: "get_user",
    description: "One person in the organization by user id (from list_users). Owners and admins only.",
    inputSchema: obj({ user_id: { type: "string" } }, ["user_id"]),
    run: async (ctx, a) => {
      if (ctx.role !== "admin") return managersOnly;
      const m = await (await getRepositories()).members.find(ctx.orgId, str(a.user_id, 80));
      return m ? { id: m.userId, name: m.name, email: m.email, role: m.role, active: m.active, paused: m.paused, joinedAt: iso(m.joinedAt) } : "That person isn't in this organization.";
    },
  },
  {
    name: "create_user",
    description: "Invite someone to the organization by email with a role (member by default). Returns an invite link they open to set a password and join; it lasts 7 days. Only an owner can invite an owner.",
    write: true,
    inputSchema: obj({ email: { type: "string" }, role: { type: "string", enum: ROLES } }, ["email"]),
    run: async (ctx, a) => {
      if (ctx.role !== "admin") return managersOnly;
      const role = a.role === undefined ? "member" : asRole(a.role);
      if (!role) return "Role must be owner, admin or member.";
      const inv = await (await service(TeamService)).invite(ctx, { email: str(a.email, 254), role });
      return { invited: inv.email, role: inv.role, inviteLink: `${appUrl()}/invite/${inv.id}`, expiresAt: iso(inv.expiresAt) };
    },
  },
  {
    name: "update_user",
    description: "Change a person in the organization: name, email, role, and/or active (false pauses them, true turns them back on). Only the fields you pass change. Owners and admins only; only an owner can change another owner or admin.",
    write: true,
    inputSchema: obj({
      user_id: { type: "string" },
      name: { type: "string" },
      email: { type: "string" },
      role: { type: "string", enum: ROLES },
      active: { type: "boolean" },
    }, ["user_id"]),
    run: async (ctx, a) => {
      if (ctx.role !== "admin") return managersOnly;
      const userId = str(a.user_id, 80);
      const team = await service(TeamService);
      const m = await (await getRepositories()).members.find(ctx.orgId, userId);
      if (!m) return "That person isn't in this organization.";
      const role = a.role === undefined ? null : asRole(a.role);
      if (a.role !== undefined && !role) return "Role must be owner, admin or member.";
      if (a.active !== undefined && typeof a.active !== "boolean") return "active must be true or false.";
      if (a.name === undefined && a.email === undefined && !role && a.active === undefined) return "Nothing to change: pass name, email, role or active.";
      const changed: string[] = [];
      if (a.name !== undefined || a.email !== undefined) {
        await team.updateMember(ctx, userId, { name: a.name === undefined ? m.name : str(a.name, 200), email: a.email === undefined ? m.email : str(a.email, 254) });
        changed.push("details");
      }
      if (role) {
        await team.setRole(ctx, userId, role);
        changed.push("role");
      }
      if (typeof a.active === "boolean") {
        await team.setActive(ctx, userId, a.active);
        changed.push(a.active ? "turned on" : "paused");
      }
      const after = await (await getRepositories()).members.find(ctx.orgId, userId);
      return { updated: changed, user: after && { id: after.userId, name: after.name, email: after.email, role: after.role, active: after.active, paused: after.paused } };
    },
  },
];

const reply = (id: Rpc["id"], result: unknown) => NextResponse.json({ jsonrpc: "2.0", id, result }, { headers: NO_STORE });
const fail = (id: Rpc["id"], code: number, message: string) =>
  NextResponse.json({ jsonrpc: "2.0", id: id ?? null, error: { code, message } }, { headers: NO_STORE });

async function handle(msg: Rpc, context: () => Promise<Ctx>, via: string | null): Promise<Response> {
  const { id, method } = msg;
  if (method.startsWith("notifications/")) return new Response(null, { status: 202, headers: NO_STORE });
  switch (method) {
    case "initialize":
      return reply(id, {
        protocolVersion: PROTOCOL,
        capabilities: { tools: {} },
        serverInfo: { name: "oxyn-crm", version: "1.0.0" },
        instructions: "OxynCRM, scoped to one organization: emails logged, the shared lead list, users, follow-ups, templates and the team league. Leads: search_leads / get_lead to read, create_lead and update_lead to write. Companies: list_companies / get_company to read, create_company and update_company to write; a lead's company text and its company_id always match. Outreach runs as two separate jobs. Profiles: get_research_batch gives leads with incomplete profiles and what is missing; save_lead_profile saves what research found, one lead per call. Sending: get_outreach_batch gives only complete, due leads, the context for each email and the team's saved templates; emails are only ever written from those templates. Emails to leads: list_emails / get_email to read; create_email fills a saved template for a lead (saved as a draft), update_email changes a draft's text, schedules it (scheduled_time) or records it as sent once you have sent it, the same as in the app (lead marked contacted, follow-up reminder set). check_outreach_email runs the rulebook checks on any email. get_signature gives your own signature; set_company_services with source links gives the facts. Users (owners/admins only): list_users / get_user to read, create_user (sends back an invite link) and update_user to write. Tools that change things work on one record by id; look the id up first. Nothing is ever deleted, and no tool sends email itself: send it, then record it.",
      });
    case "ping":
      return reply(id, {});
    case "tools/list":
      return reply(id, { tools: TOOLS.map(({ name, description, inputSchema, write }) => ({ name, description, inputSchema, annotations: write ? { readOnlyHint: false, destructiveHint: false, idempotentHint: false } : { readOnlyHint: true } })) });
    case "tools/call": {
      const tool = TOOLS.find((t) => t.name === msg.params?.name);
      if (!tool) return fail(id, -32602, "Unknown tool");
      try {
        const args = (msg.params?.arguments ?? {}) as Record<string, unknown>;
        const ctx = await context();
        const out = await tool.run(ctx, args);
        if (tool.write) {
          // Changes made over MCP are attributed to the configured user and marked as coming from MCP.
          await (await getRepositories()).audit
            .record({ orgId: ctx.orgId, actorId: ctx.userId, action: "mcp.tool", targetType: "tool", targetId: tool.name, meta: { id: typeof args.id === "string" ? args.id : undefined, ...(via ? { client: via } : {}) } })
            .catch((err) => logError("[mcp] could not record the tool call", err));
        }
        return reply(id, text(out));
      } catch (e) {
        if (e instanceof PlanLimitError || e instanceof TeamError || e instanceof LeadDenied || e instanceof OutreachError) return reply(id, { ...text(e.message), isError: true });
        if (e instanceof AccessError) return reply(id, { ...text("This connection no longer has access to that organization in OxynCRM. Connect the agent again."), isError: true });
        if (e instanceof NoPlanError) return reply(id, { ...text(upgradeMessage("mcp")), isError: true });
        logError(`[mcp] ${tool.name} failed`, e);
        return reply(id, { ...text("Could not read that right now."), isError: true });
      }
    }
    default:
      return fail(id, -32601, "Method not found");
  }
}

const status = (code: number, rpc: number, message: string, headers: Record<string, string> = {}) =>
  NextResponse.json({ jsonrpc: "2.0", id: null, error: { code: rpc, message } }, { status: code, headers: { ...NO_STORE, ...headers } });

class NoPlanError extends Error { }

/**
 * Two ways in. The MCP_ACCESS_TOKEN set on the server acts as MCP_USER_EMAIL (one fixed account). Anything else must
 * be an OAuth access token from "connect an agent": a 401 from here tells the agent where to sign in.
 */
export async function POST(req: Request) {
  const token = bearerToken(req);
  if (token) return serve(req, token, contextFor, null);
  return (await oauthPost())(req);
}

let oauthHandler: Promise<(req: Request) => Promise<Response>> | undefined;

function oauthPost() {
  return (oauthHandler ??= getAuth()
    .then((auth) =>
      requireMcpAuth(
        // Its type for the auth instance predates verification.storeIdentifier (src/server/auth/auth.ts); runtime is the same.
        auth as unknown as Parameters<typeof requireMcpAuth>[0],
        (request, claims) => {
          const userId = typeof claims.sub === "string" ? claims.sub : "";
          const orgId = typeof claims.org === "string" ? claims.org : "";
          const client = typeof claims.azp === "string" ? claims.azp : typeof claims.client_id === "string" ? claims.client_id : null;
          return serve(request, `oauth:${userId}`, () => contextForOAuth(userId, orgId, client), client);
        },
        { resource: mcpResource() },
      ),
    )
    .catch((err) => {
      oauthHandler = undefined;
      throw err;
    }));
}

async function serve(req: Request, rateKey: string, who: () => Promise<Ctx>, via: string | null): Promise<Response> {
  const retryAfter = await rateLimited(rateKey);
  if (retryAfter !== null) return status(429, -32002, "Too many requests", { "Retry-After": String(retryAfter) });

  const raw = await readCapped(req);
  if (raw === null) return status(413, -32600, `Request body is larger than ${MAX_BODY_BYTES} bytes`);
  let body: unknown;
  try {
    body = JSON.parse(raw);
  } catch {
    return fail(null, -32700, "Parse error");
  }
  const msgs = (Array.isArray(body) ? body : [body]) as Rpc[];
  if (msgs.length === 0) return fail(null, -32600, "Invalid request");
  if (msgs.length > MAX_BATCH) return fail(null, -32600, `Batch is larger than ${MAX_BATCH} messages`);
  if (msgs.some((m) => !m || m.jsonrpc !== "2.0" || typeof m.method !== "string")) return fail(null, -32600, "Invalid request");

  // User, membership and plan are looked up at most once per HTTP request, and only if a tool is called.
  let ctxPromise: Promise<Ctx> | null = null;
  const context = () =>
  (ctxPromise ??= (async () => {
    const ctx = await who();
    if (!(await (await service(PlanService)).has(ctx.orgId, "mcp"))) throw new NoPlanError();
    return ctx;
  })());

  if (msgs.length === 1) return handle(msgs[0], context, via);
  const out = await Promise.all(msgs.filter((m) => m.id !== undefined).map(async (m) => (await handle(m, context, via)).json()));
  return out.length ? NextResponse.json(out, { headers: NO_STORE }) : new Response(null, { status: 202, headers: NO_STORE });
}

export async function GET() {
  return new Response(null, { status: 405, headers: { Allow: "POST", ...NO_STORE } });
}
