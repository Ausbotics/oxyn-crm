/**
 * Guardrails: the rulebook's "Check before sending" list (§16) plus the format rules it relies on,
 * run on every filled template. Every check must pass before an email counts as ready.
 */
import {
  CLAIM_RULES, FORMATTING, MEETING_ASK, NEVER_WRITE, PRODUCT_MENTION, SPELLING_PAIRS, STEPS, wordCount,
  type Spelling, type Step,
} from "./rulebook";

/** A service fact may have no source link; a fact or own term the agent supplies always has one. */
export type Fact = { text: string; sourceUrl: string | null; kind: "service" | "fact" | "own_term" };

export type CheckId =
  | "fact_with_source" | "not_generic" | "problem_only_in_question" | "email1_about_us" | "claims"
  | "one_question_no_meeting" | "word_limit" | "never_write"
  | "greeting" | "sign_off" | "subject" | "formatting" | "spelling" | "last_note" | "new_problem";

export type Check = { id: CheckId; section: string; label: string; pass: boolean; detail?: string };

export type EmailToCheck = {
  step: Step;
  subject: string | null;
  /** Everything between greeting and sign-off. */
  paragraphs: string[];
  greeting: string;
  signOff: string;
  firstName: string;
  companyName: string;
  senderFirstName: string;
  facts: Fact[];
  spelling: Spelling | null;
  /** Email 2: the problem email 1 used, which this one must not repeat. */
  previousProblem?: string | null;
  problem?: string | null;
};

const hits = (text: string, rules: { pattern: RegExp; why: string }[]) => rules.filter((r) => r.pattern.test(text)).map((r) => `${r.why} ("${text.match(r.pattern)?.[0]}")`);

const wordRe = (w: string) => new RegExp(`\\b${w}`, "i");

export function checkEmail(e: EmailToCheck): { checks: Check[]; passed: number; total: number; ready: boolean; words: number } {
  const body = e.paragraphs.join("\n\n");
  const all = `${e.subject ?? ""}\n${e.greeting}\n${body}\n${e.signOff}`;
  const words = wordCount(body);
  const [min, max] = STEPS[e.step].words;
  const hard = STEPS[e.step].hardLimit;
  const questions = (body.match(/\?/g) ?? []).length;
  const checks: Check[] = [];
  const add = (id: CheckId, section: string, label: string, pass: boolean, detail?: string) => checks.push({ id, section, label, pass, ...(detail && !pass ? { detail } : {}) });

  // §16 Check before sending
  const unsourced = e.facts.filter((f) => f.kind !== "service" && !/^https?:\/\/\S+\.\S+/.test(f.sourceUrl ?? ""));
  add("fact_with_source", "16", "One specific fact about this company (a given fact or own term needs a source link)", e.step === 3 || (e.facts.length >= 1 && !unsourced.length),
    !e.facts.length ? "No fact about the company. Link a service, or pass a sourced fact." : "A given fact or own term has no http(s) source link.");
  const namesCompany = e.companyName.trim() !== "" && body.toLowerCase().includes(e.companyName.toLowerCase());
  add("not_generic", "16", "Could not be sent to another agency unchanged", namesCompany && (e.step === 3 || e.facts.some((f) => f.kind !== "own_term") || e.step === 2),
    namesCompany ? "Nothing in it is specific to this company." : "The company's name is not in the email.");
  const guessed = hits(body, NEVER_WRITE.filter((r) => /Problem/.test(r.why)));
  add("problem_only_in_question", "16", "The problem is raised only by the question", guessed.length === 0, guessed.join("; "));
  const neovation = (body.match(/Neovation/g) ?? []).length;
  if (e.step === 1) {
    const product = body.match(PRODUCT_MENTION)?.[0];
    add("email1_about_us", "16", "Email 1: exactly one clause about us, no product name or feature", neovation === 1 && !product,
      product ? `Mentions "${product}".` : `Neovation is mentioned ${neovation} times; it should be once.`);
  }
  const claims = hits(all, CLAIM_RULES);
  add("claims", "5", "Every claim is allowed by the claim rule", claims.length === 0, claims.join("; "));
  const meeting = all.match(MEETING_ASK)?.[0];
  const qOk = e.step === 3 ? questions <= 1 : questions === 1;
  add("one_question_no_meeting", "16", e.step === 3 ? "No meeting request, at most one question" : "One question and no meeting request", qOk && !meeting,
    meeting ? `Asks for a meeting ("${meeting}").` : `${questions} questions; it should be ${e.step === 3 ? "at most one" : "exactly one"}.`);
  add("word_limit", "16", `Within ${min} to ${max} words${e.step === 1 ? ` (hard limit ${hard})` : ""}`, words >= min && words <= hard, `${words} words.`);
  const never = hits(all, NEVER_WRITE);
  add("never_write", "12", "Free of every phrase in 'Never write'", never.length === 0, never.join("; "));

  // The format rules §16 leans on.
  add("greeting", "7", `Greeting is "Hi ${e.firstName},"`, e.greeting === `Hi ${e.firstName},`, `Greeting is "${e.greeting}".`);
  add("sign_off", "7/14", "Signed with the sender's first name, then the signature block", e.signOff.split("\n")[0]?.trim() === e.senderFirstName && /, Oxyn$/.test(e.signOff.trim()),
    "Sign-off must be the sender's first name, then '{full name}, {title}, Oxyn'.");
  if (e.step === 1) {
    const subj = e.subject ?? "";
    const n = wordCount(subj);
    const companyWords = new Set(e.companyName.split(/\s+/).map((w) => w.toLowerCase()));
    const badCase = subj.split(/\s+/).slice(1).filter((w) => /^[A-Z]/.test(w) && !companyWords.has(w.toLowerCase()));
    add("subject", "13", "Subject: 2 to 5 plain words, lower case after the first, no question, no 'Re:'",
      n >= 2 && n <= 5 + Math.max(0, companyWords.size - 1) && !/\?/.test(subj) && !/^re:/i.test(subj) && badCase.length === 0,
      `Subject "${subj}".`);
  }
  const fmt = all.match(FORMATTING)?.[0];
  add("formatting", "11", "No exclamation marks, emojis, bold or bullet points", !fmt, `Contains "${fmt}".`);
  if (e.spelling) {
    const wrong = SPELLING_PAIRS.map(([gb, us]) => (e.spelling === "british" ? us : gb)).filter((w) => wordRe(w).test(body));
    add("spelling", "11", `${e.spelling === "british" ? "British" : "US"} spelling for the region`, wrong.length === 0, `Uses ${wrong.join(", ")}.`);
  }
  if (e.step === 3) add("last_note", "9", "Says this is the last note", /last note/i.test(body), "Email 3 must say it is the last note.");
  if (e.step === 2 && e.previousProblem) add("new_problem", "8", "A different problem from email 1", e.problem !== e.previousProblem, "Same problem as email 1.");

  const passed = checks.filter((c) => c.pass).length;
  return { checks, passed, total: checks.length, ready: passed === checks.length, words };
}

/**
 * Splits a whole email someone wrote into greeting / body / sign-off so checkEmail can judge it.
 * The greeting is a first line starting "Hi"; the sign-off starts at the last line that is just the sender's first name.
 */
export function splitEmail(text: string, senderFirstName: string): { greeting: string; paragraphs: string[]; signOff: string } {
  const lines = text.replace(/\r\n/g, "\n").trim().split("\n");
  const greeting = /^(hi|hello|dear|hey)\b/i.test(lines[0] ?? "") ? lines.shift()!.trim() : "";
  let cut = -1;
  for (let i = lines.length - 1; i >= 0; i--) if (lines[i].trim() === senderFirstName.trim()) { cut = i; break; }
  const signOff = cut >= 0 ? lines.splice(cut).join("\n").trim() : "";
  const paragraphs = lines.join("\n").split(/\n\s*\n/).map((p) => p.trim()).filter(Boolean);
  return { greeting, paragraphs, signOff };
}
