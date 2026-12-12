import { createHash, timingSafeEqual } from "node:crypto";
import { NextResponse } from "next/server";
import { getRepositories } from "@/server/repositories";
import { service, type Ctx } from "@/server/services/base";
import { EmailService, type ResultsFilter } from "@/server/services/email.service";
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
import { isLeadStage, LEAD_STAGES, LEAD_TABS, readLeadFilters } from "@/lib/leads";

import { env } from "@/env";
import { logError } from "@/lib/log";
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

/** Per-token limit keyed on a hash of the token. Fails closed: if the counter can't be read, the request is refused. */
async function rateLimited(token: string): Promise<number | null> {
  try {
    const id = "rate-limit:mcp:" + createHash("sha256").update(token).digest("hex");
    const counters = (await getRepositories()).rateLimits;
    const { count, secondsLeft } = await counters.hit(id, RATE.window);
    if (Math.random() < 0.01) void counters.purgeEnded("rate-limit:").catch(() => {});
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
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    size += value.byteLength;
    if (size > MAX_BODY_BYTES) {
      await reader.cancel().catch(() => {});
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
    description: "The team's saved email templates (subject and text with merge fields like {{first_name}}).",
    inputSchema: obj(),
    run: async (ctx) => (await (await service(TemplateService)).list(ctx)).map((t) => ({ id: t.id, name: t.name, subject: t.subject, body: t.body })),
  },
  {
    name: "fill_template",
    description: "Fills a saved template in for one lead (their name, company, city) and your name, ready to paste into Gmail. It does not send anything.",
    inputSchema: obj({ template_id: { type: "string" }, lead_id: { type: "string" } }, ["template_id", "lead_id"]),
    run: async (ctx, a) => (await (await service(TemplateService)).fill(ctx, str(a.template_id, 80), { leadId: str(a.lead_id, 80) })) ?? "That template or lead wasn't found.",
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
];

const reply = (id: Rpc["id"], result: unknown) => NextResponse.json({ jsonrpc: "2.0", id, result }, { headers: NO_STORE });
const fail = (id: Rpc["id"], code: number, message: string) =>
  NextResponse.json({ jsonrpc: "2.0", id: id ?? null, error: { code, message } }, { headers: NO_STORE });

async function handle(msg: Rpc, context: () => Promise<Ctx>): Promise<Response> {
  const { id, method } = msg;
  if (method.startsWith("notifications/")) return new Response(null, { status: 202, headers: NO_STORE });
  switch (method) {
    case "initialize":
      return reply(id, {
        protocolVersion: PROTOCOL,
        capabilities: { tools: {} },
        serverInfo: { name: "oxyn-crm", version: "1.0.0" },
        instructions: "OxynCRM: emails logged, the shared lead list, follow-ups, templates and the team league. Tools that change things (mark done, snooze, replied, stage, note, claim) work on one record by id; look the id up first. Nothing is ever deleted or sent.",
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
            .record({ orgId: ctx.orgId, actorId: ctx.userId, action: "mcp.tool", targetType: "tool", targetId: tool.name, meta: { id: typeof args.id === "string" ? args.id : undefined } })
            .catch((err) => logError("[mcp] could not record the tool call", err));
        }
        return reply(id, text(out));
      } catch (e) {
        if (e instanceof NoPlanError) return reply(id, { ...text(upgradeMessage("mcp")), isError: true });
        if (e instanceof PlanLimitError) return reply(id, { ...text(e.message), isError: true });
        logError(`[mcp] ${tool.name}`, e);
        return reply(id, { ...text("Could not read that right now."), isError: true });
      }
    }
    default:
      return fail(id, -32601, "Method not found");
  }
}

const status = (code: number, rpc: number, message: string, headers: Record<string, string> = {}) =>
  NextResponse.json({ jsonrpc: "2.0", id: null, error: { code: rpc, message } }, { status: code, headers: { ...NO_STORE, ...headers } });

class NoPlanError extends Error {}

export async function POST(req: Request) {
  const token = bearerToken(req);
  if (!token) return status(401, -32001, "Unauthorized", { "WWW-Authenticate": "Bearer" });

  const retryAfter = await rateLimited(token);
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
      const ctx = await contextFor();
      if (!(await (await service(PlanService)).has(ctx.orgId, "mcp"))) throw new NoPlanError();
      return ctx;
    })());

  if (msgs.length === 1) return handle(msgs[0], context);
  const out = await Promise.all(msgs.filter((m) => m.id !== undefined).map(async (m) => (await handle(m, context)).json()));
  return out.length ? NextResponse.json(out, { headers: NO_STORE }) : new Response(null, { status: 202, headers: NO_STORE });
}

export async function GET() {
  return new Response(null, { status: 405, headers: { Allow: "POST", ...NO_STORE } });
}
