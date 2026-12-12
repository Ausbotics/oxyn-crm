/**
 * The mapping between a lead + its company and what goes into an outreach email, following the rulebook.
 *
 * assess() needs no template. It returns:
 *  - flags: anything incomplete or wrong on the lead, company, services or sequence (blocker / incomplete / warning).
 *    A lead with any of them is not handed to the agent at all (see isSendable).
 *  - role (§2): founder/MD/CEO or operations head/COO, what they care about, what to avoid, the voice (§11).
 *  - questioning (§3, §4): all four problems, each marked best fit for the role, allowed because research
 *    points to it, or not for this reader, and whether it may be raised in the next email.
 *  - content: everything that goes into the next email, filled in for this lead: greeting, sign-off, thread
 *    subject, and per usable problem its subject line, bank question, reason clause, the sentence about what
 *    we built, the services phrase and the facts with their sources. The agent drops these into the
 *    templates (every {{slot}} has a value here) and can cycle through them freely.
 *
 * fill() does the same thing on the server for one template, then runs every guardrail (outreach_draft).
 */
import { checkEmail, type Check, type Fact } from "./check";
import {
  ABOUT_US, MEDCOM_INDUSTRY, PROBLEMS, PROBLEM_KEYS, QUESTION_BANK, READERS, REGIONS, STAFF_RANGE, STEPS, SUBJECT,
  defaultVoice, regionOf, roleMatch, staffRange,
  type Problem, type Reader, type Region, type Spelling, type Step, type Voice,
} from "./rulebook";
import { NEOVATION_LINES, NEOVATION_SAFE_LINE, workLine, type OutreachTemplate } from "./templates";
import { signatureBlock } from "./signatures";

export type OutreachLead = {
  id: string; email: string; name: string | null; title: string | null; country: string | null; tags: string | null; stage: string | null;
  state: "open" | "held" | "contacted"; heldBy: string | null;
  /** Verified by a user: profile rules (lead, company, services) become warnings and gaps get neutral fallbacks. */
  verified?: boolean;
};
export type OutreachCompany = { id: string; name: string; size: string | null; country: string | null; website: string | null; domain: string | null; industry: string | null };
export type CompanyServiceFact = { serviceId: string; name: string; phrase: string; problems: string[]; sourceUrl: string | null; evidence: string | null };
export type OutreachHistory = {
  /** Emails already sent to this lead (from the emails log), oldest first. */
  sent: { sentAt: Date; step: number; subject: string | null }[];
  /** Earlier outreach drafts for this lead, newest first. */
  drafts: { step: number; problem: string | null; subject: string | null; templateKey: string }[];
};
export type Sender = { userId: string; firstName: string; fullName: string; title: string | null };
export type SourcedText = { text: string; sourceUrl: string };

export type MapOptions = {
  voice?: Voice;
  /** A sourced fact for "fact" openers, written as what follows the company name: "is hiring two medical writers". */
  fact?: SourcedText;
  /** The prospect's own word for pass-through costs (§4), e.g. "OOPs", with its source. */
  ownTerm?: SourcedText;
  /** Problems the sender confirmed were a real part of the Neovation build (§5). Default: none. */
  neovationConfirmed?: Problem[];
  now?: Date;
};

export type FlagLevel = "blocker" | "incomplete" | "warning";
/** overridden: the rule was broken but the lead is verified by a user, so it no longer holds the lead back. */
export type Flag = { on: "lead" | "company" | "services" | "sequence"; field: string; level: FlagLevel; message: string; section: string; overridden?: boolean };

/** What "verified by user" can't override: asked to stop, held by a teammate, and the sequence (replies, gaps, three sent). */
const NEVER_OVERRIDDEN = new Set(["lead.tags", "lead.held_by"]);
/** Email checks a verified lead may fail and still be ready: they need research the user chose to skip. */
const VERIFIED_SKIPS = new Set<string>(["fact_with_source", "not_generic"]);
/** Fallbacks for a verified lead's gaps. Neutral, never a claim about the company. */
const VERIFIED_FALLBACK = { firstName: "there", reader: "founder" as Reader, company: "your agency", servicePhrase: "client projects" };

export type Fit = "best_fit" | "research_points_to_it" | "not_for_this_reader";

export type RoleQuestion = { problem: Problem; label: string; fit: Fit; usable: boolean; why: string; evidence: string[] };

/** What goes into the email for one problem. Keys under slots match the template {{slots}}. */
export type ProblemContent = {
  problem: Problem;
  label: string;
  fit: Fit;
  why: string;
  /** Email 1's subject (§13); emails 2 and 3 use content.threadSubject. */
  subject: string | null;
  /** The bank question for this email (§4). */
  question: string;
  slots: Record<string, string>;
  facts: { fact: string; source: string | null }[];
};

export type EmailContent = {
  step: Step;
  greeting: string;
  /** Sender first name, then '{full name}, {title}, Oxyn' (§14). Null without a sender title. */
  signOff: string | null;
  /** Emails 2 and 3 reply in the email 1 thread (§8). */
  threadSubject: string | null;
  spelling: Spelling;
  wordLimit: { min: number; max: number; hardLimit: number };
  /** Slots that are the same whatever the problem. */
  slots: Record<string, string>;
  /** Email 1 and 2: the problems that may be raised, best fit first. Email 3 raises none. */
  problems: ProblemContent[];
};

export type Assessment = {
  ok: boolean;
  flags: Flag[];
  role: { reader: Reader | null; label: string | null; title: string | null; matched: string | null; cares: string | null; avoid: string | null; voice: Voice | null };
  questioning: RoleQuestion[];
  sequence: { next: Step | null; sent: number; notBefore: string | null; previousProblem: Problem | null };
  region: Region | null;
  spelling: Spelling;
  firstName: string | null;
  facts: Fact[];
  content: EmailContent | null;
  /** Verified by a user: profile rules were overridden (see flags marked overridden). */
  verified: boolean;
};

/** Only warnings that don't touch the lead or company being complete; everything else keeps a lead from the agent. */
const HARMLESS = new Set<string>();
export const isSendable = (a: Assessment) => a.ok && a.content !== null && a.flags.every((f) => f.level === "warning" && (f.overridden || HARMLESS.has(`${f.on}.${f.field}`)));

/**
 * Which agent a lead belongs to. The two never overlap:
 *  - research: the profile has gaps research can fill (lead, company or services). Only the profile agent sees it.
 *  - ready: complete and due. Only the sending agent sees it.
 *  - waiting: complete, but the next email isn't due yet (or email 1's problem is unknown).
 *  - closed: a blocker no research fixes (wrong role, asked to stop, out of range or region, replied, three sent, held by a teammate).
 */
export type LeadStatus = "research" | "ready" | "waiting" | "closed";

/** Flags the profile agent can act on: everything on the lead, company or services except a harmless one. */
export const researchFlags = (a: Assessment) => a.flags.filter((f) => f.on !== "sequence" && f.level !== "blocker" && !f.overridden && !HARMLESS.has(`${f.on}.${f.field}`));

export function statusOf(a: Assessment): LeadStatus {
  if (a.flags.some((f) => f.level === "blocker")) return "closed";
  if (researchFlags(a).length) return "research";
  return isSendable(a) ? "ready" : "waiting";
}

const STOP_TAGS = /\b(do[- ]?not[- ]?contact|dnc|unsubscribed?|opt[- ]?out|stop|bounced)\b/i;
const COUNTRY_WORDS: Record<string, string> = { uk: "the UK", us: "the US", usa: "the US", uae: "the UAE", "united kingdom": "the UK", "united states": "the US", "united arab emirates": "the UAE", "united states of america": "the US", netherlands: "the Netherlands", philippines: "the Philippines" };

export const firstNameOf = (name: string | null | undefined) => {
  const first = (name ?? "").trim().split(/\s+/)[0] ?? "";
  return /^[\p{L}][\p{L}'’-]*$/u.test(first) && first.length > 1 ? first[0].toUpperCase() + first.slice(1) : null;
};

const readerPhrase = (r: Reader) => (r === "founder" ? "a founder, MD or CEO" : "an operations head or COO");

function addWorkingDays(from: Date, days: number): Date {
  const d = new Date(from);
  let left = days;
  while (left > 0) {
    d.setUTCDate(d.getUTCDate() + 1);
    if (d.getUTCDay() !== 0 && d.getUTCDay() !== 6) left--;
  }
  return d;
}

/** "congress work" + "advisory board work" -> "congress and advisory board work". At most two. */
export function joinPhrases(phrases: string[]): string {
  const two = [...new Set(phrases)].slice(0, 2);
  if (two.length < 2) return two[0] ?? "";
  const [a, b] = two;
  const last = (s: string) => s.split(" ").slice(-1)[0];
  if (last(a) === last(b) && a.includes(" ") && b.includes(" ")) return `${a.split(" ").slice(0, -1).join(" ")} and ${b}`;
  return `${a} and ${b}`;
}

function regionPhrase(country: string | null): string {
  const c = country?.trim();
  if (!c) return "";
  return ` in ${COUNTRY_WORDS[c.toLowerCase()] ?? (c.length <= 3 ? c.toUpperCase() : c)}`;
}

/** The email 1 draft that went out: the one whose subject the sent email 1 carries, else the latest email 1 draft. */
function emailOneOf(history: OutreachHistory) {
  const sentSubject = history.sent.find((s) => s.step === 1)?.subject?.trim().toLowerCase();
  const ones = history.drafts.filter((d) => d.step === 1);
  return (sentSubject && ones.find((d) => d.subject?.trim().toLowerCase() === sentSubject)) || ones[0] || null;
}

const fillIn = (s: string, values: Record<string, string>) => s.replace(/\{\{(\w+)\??\}\}/g, (_m, k: string) => values[k] ?? "");

export function assess(lead: OutreachLead, company: OutreachCompany | null, services: CompanyServiceFact[], history: OutreachHistory, sender: Sender | null, opts: MapOptions = {}): Assessment {
  const flags: Flag[] = [];
  const verified = Boolean(lead.verified);
  const flag = (on: Flag["on"], field: string, level: FlagLevel, message: string, section: string) =>
    verified && on !== "sequence" && !NEVER_OVERRIDDEN.has(`${on}.${field}`)
      ? flags.push({ on, field, level: "warning", message: `Overridden (verified by user): ${message}`, section, overridden: true })
      : flags.push({ on, field, level, message, section });
  const now = opts.now ?? new Date();

  // ---- The lead ----
  const role = roleMatch(lead.title);
  if (!lead.title?.trim()) flag("lead", "title", "incomplete", "No job title, so the role can't be told: founder/MD/CEO or operations head/COO.", "2");
  else if (!role.reader) flag("lead", "title", "blocker", `"${lead.title}" is neither a founder/MD/CEO nor an operations head/COO. Say so and do not write the email.`, "2");
  const realFirstName = firstNameOf(lead.name);
  const firstName = realFirstName ?? (verified ? VERIFIED_FALLBACK.firstName : null);
  const reader: Reader | null = role.reader ?? (verified ? VERIFIED_FALLBACK.reader : null);
  if (!lead.name?.trim()) flag("lead", "name", "incomplete", "No name: the greeting is \"Hi [First name],\".", "7");
  else if (!realFirstName) flag("lead", "name", "incomplete", `Can't read a first name from "${lead.name}" for the greeting.`, "7");
  if (lead.tags && STOP_TAGS.test(lead.tags)) flag("lead", "tags", "blocker", `Tagged "${lead.tags}": anyone who asked to stop is never emailed again.`, "9");
  if (lead.state !== "open" && lead.heldBy && sender && lead.heldBy !== sender.userId) flag("lead", "held_by", "blocker", `The lead is ${lead.state} by a teammate.`, "-");

  // ---- The company ----
  if (!company) flag("company", "company", "incomplete", "The lead isn't linked to a company.", "2");
  else {
    const range = staffRange(company.size);
    if (!company.size) flag("company", "size", "incomplete", "Staff size unknown: we email agencies with 10 to 100 staff.", "2");
    else if (!range) flag("company", "size", "incomplete", `Can't read a staff count from "${company.size}".`, "2");
    else if (range[1] < STAFF_RANGE.min || range[0] > STAFF_RANGE.max) flag("company", "size", "blocker", `${company.size} staff is outside the 10 to 100 we email.`, "2");
    if (!company.industry) flag("company", "industry", "incomplete", "Industry unknown: we only email medical communications agencies.", "2");
    else if (!MEDCOM_INDUSTRY.test(company.industry)) flag("company", "industry", "warning", `Industry "${company.industry}" doesn't read as a medical communications agency. Check before writing.`, "2");
    if (!company.website && !company.domain) flag("company", "website", "incomplete", "No website or domain to research and source facts from.", "6");
  }
  const country = company?.country ?? lead.country;
  const region = regionOf(country);
  if (!country) flag("company", "country", "incomplete", "Country unknown, so the region can't be checked and the spelling can't be chosen.", "2, 11");
  else if (!region) flag("company", "country", "blocker", `"${country}" is outside the regions we email: Singapore and South-East Asia, India, the Middle East, the US, the UK and Europe.`, "2");
  if (company?.country && lead.country && regionOf(lead.country) && regionOf(lead.country) !== region) flag("lead", "country", "warning", `The lead's country (${lead.country}) and the company's (${company.country}) disagree. Say so; don't pick one silently.`, "6");
  const spelling: Spelling = region ? REGIONS[region].spelling : "british";

  // ---- Services: the facts we may use (a source link is optional) ----
  const sourced = services;
  if (company && !sourced.length && !opts.fact) flag("services", "fact", "incomplete", "No specific fact about the company: link at least one service from the catalogue. Never write a generic email.", "6");
  const serviceFact = (s: CompanyServiceFact) => ({ text: `${company?.name ?? "The company"} offers ${s.name.toLowerCase()}${s.evidence ? ` (${s.evidence})` : ""}`, sourceUrl: s.sourceUrl ?? null, kind: "service" as const });
  const facts: Fact[] = sourced.map(serviceFact);
  if (opts.fact) facts.push({ text: `${company?.name ?? "The company"} ${opts.fact.text}`, sourceUrl: opts.fact.sourceUrl, kind: "fact" });
  if (opts.ownTerm) facts.push({ text: `Their own term for pass-through costs: "${opts.ownTerm.text}"`, sourceUrl: opts.ownTerm.sourceUrl, kind: "own_term" });

  // ---- The sequence ----
  if (lead.stage) flag("sequence", "stage", "blocker", `At stage "${lead.stage}": they replied, so templates stop. Answer what they said yourself.`, "10");
  const sent = history.sent.length;
  const next = sent >= 3 ? null : ((sent + 1) as Step);
  if (next === null) flag("sequence", "sent", "blocker", "Three emails sent. Stop unless they reply.", "9");
  const last = history.sent[history.sent.length - 1];
  let notBefore: Date | null = null;
  if (next === 2 && last) notBefore = addWorkingDays(last.sentAt, STEPS[2].gapWorkingDays!);
  if (next === 3 && last) notBefore = new Date(last.sentAt.getTime() + STEPS[3].gapDays! * 86_400_000);
  if (notBefore && notBefore > now) flag("sequence", "gap", "warning", `Not due yet: email ${next} is due from ${notBefore.toISOString().slice(0, 10)}.`, next === 2 ? "8" : "9");
  const previousProblem = next && next > 1 ? ((emailOneOf(history)?.problem as Problem | null) ?? null) : null;
  if (next === 2 && !previousProblem) flag("sequence", "email1", "warning", "Email 1's problem isn't known (no draft for it), so email 2 can't be kept to a different one.", "8");

  // ---- Role-relevant questioning (§3, §4) ----
  const questioning: RoleQuestion[] = PROBLEM_KEYS.map((problem) => {
    const info = PROBLEMS[problem];
    const evidence = sourced.filter((s) => s.problems.includes(problem)).map((s) => s.name);
    const fit: Fit = !reader ? "not_for_this_reader" : info.bestFit === reader ? "best_fit" : evidence.length ? "research_points_to_it" : "not_for_this_reader";
    const repeat = next === 2 && previousProblem === problem;
    const usable = Boolean(reader) && fit !== "not_for_this_reader" && !repeat && (next === 1 || next === 2);
    const why = !reader
      ? "No usable role, so no problem can be raised"
      : repeat
        ? "Email 1 raised this; email 2 needs a different problem"
        : fit === "best_fit"
          ? `Best fit for ${readerPhrase(reader)}`
          : fit === "research_points_to_it"
            ? `Not the usual pairing, but research points to it: ${evidence.join(", ")}`
            : `Best fit for ${readerPhrase(info.bestFit)}, and nothing in the research points to it`;
    return { problem, label: info.label, fit, usable, why, evidence };
  });
  const order: Record<Fit, number> = { best_fit: 0, research_points_to_it: 1, not_for_this_reader: 2 };
  questioning.sort((a, b) => order[a.fit] - order[b.fit]);

  // ---- The content for the next email ----
  const ok = !flags.some((f) => f.level === "blocker" || f.level === "incomplete");
  let content: EmailContent | null = null;
  const companyName = company?.name ?? (verified ? VERIFIED_FALLBACK.company : null);
  if (ok && next && companyName && firstName && reader) {
    const ptTerm = opts.ownTerm?.text.trim() || "pass-through costs";
    const common: Record<string, string> = {
      first_name: firstName,
      company: companyName,
      region_phrase: regionPhrase(company?.country ?? lead.country),
      pt_term: ptTerm,
      ...(opts.fact ? { fact: opts.fact.text.trim().replace(/[.\s]+$/, "") } : {}),
    };
    const firstSubject = history.sent.find((s) => s.step === 1)?.subject ?? emailOneOf(history)?.subject ?? null;
    const problems: ProblemContent[] = next === 3 ? [] : questioning.filter((q) => q.usable).map((q) => {
      const relevant = sourced.filter((s) => s.problems.includes(q.problem));
      const used = (relevant.length ? relevant : sourced).slice(0, 2);
      const confirmed = Boolean(opts.neovationConfirmed?.includes(q.problem));
      const servicePhrase = joinPhrases(used.map((s) => s.phrase)) || (verified ? VERIFIED_FALLBACK.servicePhrase : "");
      const slots: Record<string, string> = { service_phrase: servicePhrase };
      if (next === 1) slots.about_us = confirmed ? ABOUT_US.confirmed[q.problem] : ABOUT_US.safe;
      if (next === 2) {
        slots.neovation_line = confirmed ? NEOVATION_LINES[q.problem] : NEOVATION_SAFE_LINE;
        if (servicePhrase) slots.work_line = workLine(q.problem).replace("{{service_phrase}}", servicePhrase);
      }
      const values = { ...common, ...slots };
      return {
        problem: q.problem, label: q.label, fit: q.fit, why: q.why,
        subject: next === 1 ? fillIn(SUBJECT[q.problem], values) : null,
        question: fillIn(QUESTION_BANK[q.problem][next === 1 ? 0 : 1], values),
        slots,
        facts: used.map(serviceFact).map((f) => ({ fact: f.text, source: f.sourceUrl })),
      };
    });
    content = {
      step: next,
      greeting: `Hi ${firstName},`,
      signOff: sender?.title ? signatureBlock({ firstName: sender.firstName, fullName: sender.fullName, title: sender.title }) : null,
      threadSubject: next > 1 && firstSubject ? `Re: ${firstSubject.replace(/^re:\s*/i, "")}` : null,
      spelling,
      wordLimit: { min: STEPS[next].words[0], max: STEPS[next].words[1], hardLimit: STEPS[next].hardLimit },
      slots: common,
      problems,
    };
    if (next < 3 && !problems.length) flag("sequence", "problems", "blocker", "No problem may be raised in this email for this reader.", "3");
  }

  const r = reader;
  return {
    ok: !flags.some((f) => f.level === "blocker" || f.level === "incomplete"),
    flags,
    role: { reader: r, label: r ? READERS[r].label : null, title: lead.title, matched: role.matched, cares: r ? READERS[r].cares : null, avoid: r ? READERS[r].avoid : null, voice: opts.voice ?? (r ? defaultVoice(r) : null) },
    questioning,
    sequence: { next, sent, notBefore: notBefore?.toISOString().slice(0, 10) ?? null, previousProblem },
    region, spelling, firstName, facts, content, verified,
  };
}

export type Filled = {
  templateKey: string;
  step: Step;
  problem: Problem | null;
  subject: string | null;
  /** The whole email, ready to paste: greeting, body, sign-off and signature. */
  email: string;
  paragraphs: string[];
  facts: Fact[];
  whyThisAngle: string;
  checks: Check[];
  passed: number;
  total: number;
  ready: boolean;
  words: number;
};

/** Fills one template from the assessment's content, then runs every guardrail. Nothing is made up here. */
export function fill(a: Assessment, t: OutreachTemplate, sender: Sender): Filled | { error: string } {
  const stops = a.flags.filter((f) => f.level === "blocker" || f.level === "incomplete");
  if (stops.length || !a.content || !a.role.reader || !a.firstName) return { error: stops.map((b) => `${b.message} (§${b.section})`).join(" ") || "Can't write this email." };
  const c = a.content;
  if (t.step !== c.step) return { error: `"${t.key}" is email ${t.step}, but email ${c.step} is next.` };
  if (!c.signOff || !sender.title) return { error: "The sender's job title is missing. The signature is '{full name}, {title}, Oxyn' and is never invented (§14)." };
  const pc = t.problem ? c.problems.find((p) => p.problem === t.problem) : null;
  if (t.problem && !pc) return { error: `"${t.key}" raises ${t.problem}, which may not be raised here: ${a.questioning.find((q) => q.problem === t.problem)?.why}.` };
  const values: Record<string, string> = { ...c.slots, ...(pc?.slots ?? {}) };

  const missing: string[] = [];
  const render = (s: string) =>
    s.replace(/\{\{(\w+)(\?)?\}\}/g, (_m, k: string, opt: string) => {
      const v = values[k];
      if (!v && !opt) missing.push(k);
      return v ?? "";
    });
  const paragraphs = t.paragraphs.map(render).map((x) => x.replace(/\s{2,}/g, " ").trim()).filter(Boolean).map((x) => x[0].toUpperCase() + x.slice(1));
  if (missing.length) return { error: `Missing data for: ${[...new Set(missing)].join(", ")}.` };

  const subject = t.subject ? render(t.subject) : c.threadSubject;
  const used = a.facts.filter((f) =>
    f.kind === "service" ? t.opener === "services" || (t.step === 2 && Boolean(values.work_line)) : f.kind === "fact" ? t.opener === "fact" : /pt_term/.test(t.paragraphs.join(" ")),
  );
  const result = checkEmail({
    step: t.step, subject, paragraphs, greeting: c.greeting, signOff: c.signOff, firstName: a.firstName, companyName: values.company,
    senderFirstName: sender.firstName, facts: used, spelling: a.spelling, previousProblem: a.sequence.previousProblem, problem: t.problem,
  });
  if (a.verified) {
    // A verified lead may lack the research these checks need; the user chose to send anyway.
    for (const c of result.checks) if (!c.pass && VERIFIED_SKIPS.has(c.id)) c.detail = `${c.detail ? `${c.detail} ` : ""}Skipped: verified by user.`;
    result.ready = result.checks.every((c) => c.pass || VERIFIED_SKIPS.has(c.id));
  }
  const whyThisAngle = pc
    ? `${pc.label}, raised by the question only.\n${pc.why}. They care about ${READERS[a.role.reader].cares.toLowerCase()}.`
    : "The last note: one easy way to answer, then stop.\nNo new problem and no pressure.";
  return { templateKey: t.key, step: t.step, problem: t.problem, subject, email: [c.greeting, ...paragraphs, c.signOff].join("\n\n"), paragraphs, facts: used, whyThisAngle, ...result };
}
