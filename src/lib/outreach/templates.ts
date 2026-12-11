/**
 * The outreach templates. The agent never writes free text: it picks one of these (or lets the mapping
 * pick) and the server fills every {{slot}} from the lead, the company, its services and the sender.
 * Wording comes from the rulebook's question bank (§4), reason clause (§5) and examples (§15).
 *
 * Slots:
 *   first_name, company           lead and company records
 *   service_phrase, region_phrase linked services that have a source link; the company's country
 *   fact                          a sourced fact the agent supplies, as a predicate: "is hiring two medical writers"
 *   about_us                      §5 reason clause (the "confirmed" form only if the sender confirmed it)
 *   neovation_line                email 2: what we built for that problem, or the plain reason when not confirmed
 *   pt_term                       "pass-through costs", or the prospect's own sourced term (§4)
 * A slot written {{name?}} is optional and drops out (with the text it carries) when empty.
 */
import { PROBLEM_KEYS, PROBLEMS as PROBLEM_INFO, QUESTION_BANK, SUBJECT, type Problem, type Reader, type Step } from "./rulebook";

export type Opener = "services" | "fact" | "none";

export type OutreachTemplate = {
  key: string;
  step: Step;
  problem: Problem | null;
  /** Readers this template suits. Other readers only when research points to its problem (§3). */
  readers: Reader[];
  opener: Opener;
  /** Email 1 subject (§13). Emails 2 and 3 reply in the same thread, so they have none. */
  subject: string | null;
  /** The body between greeting and sign-off: what the word limits count. */
  paragraphs: string[];
  note: string;
};

const BOTH: Reader[] = ["founder", "operations"];

// §5 "the same reason for asking", for email 2 when the Neovation build was not confirmed for this problem.
export const NEOVATION_SAFE_LINE = "Same reason for asking as before: we built the internal system for Neovation, a medcom agency.";

/** §8 "one plain sentence on what we built for that problem at Neovation". Only when the sender confirmed it. */
export const NEOVATION_LINES: Record<Problem, string> = {
  billing_view: "At Neovation a project that slipped used to reach the billing forecast late. We built it so the forecast moves when the project does.",
  pass_through: "At Neovation venue and honoraria spend used to sit in the same figures as fees. We built it so the two are kept apart from the start.",
  capacity: "At Neovation it was hard to see who was free before saying yes to new work. We built it so that is clear before the yes.",
  rekeying: "At Neovation a won pitch used to be typed again as a project, then again for invoicing. We built it so it is entered once and carried through.",
};

/** Allowed guesses about what the work involves (§7 "Fact and guess"), never about a problem. */
const WORK_GUESS: Record<Problem, string> = {
  billing_view: "so I'd guess a lot of the work runs as projects that are invoiced at different points",
  pass_through: "so I'd guess a fair share of what you invoice is pass-through: venues, honoraria, vendors",
  capacity: "so I'd guess a new project often draws on both staff and freelancers",
  rekeying: "so I'd guess one project passes through a few teams before it is invoiced",
};

const QUESTION = QUESTION_BANK;
const PROBLEMS = PROBLEM_KEYS;
const FIT = Object.fromEntries(PROBLEMS.map((p) => [p, PROBLEM_INFO[p].bestFit])) as Record<Problem, Reader>;

function emailOne(problem: Problem, opener: "services" | "fact"): OutreachTemplate {
  const first =
    opener === "services"
      ? `{{company}} runs {{service_phrase}}{{region_phrase?}}, ${WORK_GUESS[problem]}.`
      : `I saw {{company}} {{fact}}, ${WORK_GUESS[problem]}.`;
  return {
    key: `e1-${problem.replace("_", "-")}-${opener}`,
    step: 1,
    problem,
    readers: [FIT[problem]],
    opener,
    subject: SUBJECT[problem],
    paragraphs: [first, "{{about_us}}", QUESTION[problem][0]],
    note: opener === "services" ? "Opens on the services the company lists." : "Opens on one sourced fact the agent supplies (hire, office, acquisition, news).",
  };
}

function emailTwo(problem: Problem): OutreachTemplate {
  return {
    key: `e2-${problem.replace("_", "-")}`,
    step: 2,
    problem,
    readers: [FIT[problem]],
    opener: "none",
    subject: null,
    paragraphs: ["A different angle. {{neovation_line}}", "{{work_line?}}", QUESTION[problem][1]],
    note: "A different problem from email 1, same thread, one question.",
  };
}

export const TEMPLATES: OutreachTemplate[] = [
  ...PROBLEMS.flatMap((p) => [emailOne(p, "services"), emailOne(p, "fact")]),
  ...PROBLEMS.map(emailTwo),
  {
    key: "e3-close",
    step: 3,
    problem: null,
    readers: BOTH,
    opener: "none",
    subject: null,
    paragraphs: [
      `Last note from me. If running pipeline, projects and billing in one place is not a concern at {{company}}, a one-word "no" is fine. If someone else looks after it, I'd be glad of their name.`,
    ],
    note: "The last note: one easy way to answer, then stop (§9).",
  },
];

export const templateByKey = (key: string) => TEMPLATES.find((t) => t.key === key) ?? null;

/** Email 2's optional line: the same work guess as email 1, about the services they list. */
export const workLine = (problem: Problem) => `With {{service_phrase}}, I'd guess ${WORK_GUESS[problem].replace(/^so I'd guess /, "")}.`;

/** Slot names used anywhere in a template (optional ones without the "?"). */
export function slotsOf(t: OutreachTemplate): string[] {
  const text = [t.subject ?? "", ...t.paragraphs].join(" ");
  return [...new Set([...text.matchAll(/\{\{(\w+)\??\}\}/g)].map((m) => m[1]))];
}
