/**
 * The Oxyn Outreach Email Rulebook (v2.1) as data. Section numbers in comments point at the rulebook.
 * Templates, the lead/company mapping and the checks all read from here, so a rule lives in one place.
 */

export const RULEBOOK_VERSION = "2.1";

// §3 The four problems. One per email, raised only through the question.
export const PROBLEMS = {
  billing_view: { label: "No early view of billing", plain: "billing view", bestFit: "founder" as Reader, what: "Leadership cannot easily see what work is coming, when it will be invoiced and when the cash arrives." },
  pass_through: { label: "Pass-through costs mixed with fees", plain: "pass-through costs", bestFit: "founder" as Reader, what: "Client-reimbursed spend (venues, honoraria, vendors) sits in the same figures as agency fees, so revenue and margin are hard to trust." },
  capacity: { label: "Capacity and staffing", plain: "capacity planning", bestFit: "operations" as Reader, what: "Hard to know whether writers, designers and freelancers are free before saying yes to new work." },
  rekeying: { label: "Re-keying between tools", plain: "re-keying", bestFit: "operations" as Reader, what: "The same project is typed again into the pipeline tracker, the project tool and the invoice sheet." },
} as const;
export type Problem = keyof typeof PROBLEMS;
export const PROBLEM_KEYS = Object.keys(PROBLEMS) as Problem[];
export const isProblem = (v: unknown): v is Problem => typeof v === "string" && v in PROBLEMS;

// §4 Question bank. [email 1 question, email 2 question] per problem; {{company}} and {{pt_term}} are filled in.
export const QUESTION_BANK: Record<Problem, [string, string]> = {
  billing_view: ["How far ahead can you see what {{company}} will invoice?", "When a project slips at {{company}}, how does that reach your billing forecast?"],
  pass_through: ["How do you keep {{pt_term}} apart from fees at {{company}} today?", "Does your margin figure at {{company}} include {{pt_term}}, or are they stripped out?"],
  capacity: ["How do you check who is free before you say yes to a new project at {{company}}?", "Where do freelancers sit in capacity planning at {{company}}?"],
  rekeying: ["When a pitch is won, how does it become a project at {{company}}?", "How many places does a new project at {{company}} get entered before the first invoice goes out?"],
};

// §13 Subject lines for email 1.
export const SUBJECT: Record<Problem, string> = {
  billing_view: "Billing view at {{company}}",
  pass_through: "Pass-through costs at {{company}}",
  capacity: "Capacity planning at {{company}}",
  rekeying: "New projects at {{company}}",
};

// §2 Readers: two only. Anyone else: say so and do not write the email.
export type Reader = "founder" | "operations";
export const READERS: Record<Reader, { label: string; cares: string; avoid: string }> = {
  founder: { label: "Founder, MD or CEO", cares: "Knowing what work is coming, when it bills, whether the agency is making money", avoid: "Detail about process or tools" },
  operations: { label: "Operations head or COO", cares: "Handovers between teams, who is free to take work, fewer trackers to keep up", avoid: "Big claims about growth or strategy" },
};
const FOUNDER_TITLE = /\b(founder|co-?founder|ceo|chief executive|managing director|\bmd\b|owner|president|managing partner|principal)\b/i;
const OPERATIONS_TITLE = /\b(coo|chief operating|operations|ops|delivery director|head of delivery|director of delivery|resource manager|head of resourcing|general manager)\b/i;
/** Founder wins when a title says both ("Founder and COO"). Null when the person is neither reader. */
export function readerOf(title: string | null | undefined): Reader | null {
  return roleMatch(title).reader;
}
/** The reader a job title points to, and the words in it that decided it. */
export function roleMatch(title: string | null | undefined): { reader: Reader | null; matched: string | null } {
  if (!title) return { reader: null, matched: null };
  const f = title.match(FOUNDER_TITLE);
  if (f) return { reader: "founder", matched: f[0] };
  const o = title.match(OPERATIONS_TITLE);
  if (o) return { reader: "operations", matched: o[0] };
  return { reader: null, matched: null };
}

// §2 Companies: medical communications agencies. A company industry that says otherwise is worth a second look.
export const MEDCOM_INDUSTRY = /medic|medcom|med comms|healthcare comm|health comm|scientific comm|pharma|life science|healthcare/i;

// §11 Voices. Default: founder to founder for founders, industry peer for operations heads.
export type Voice = "founder_to_founder" | "industry_peer";
export const VOICES: Record<Voice, string> = {
  founder_to_founder: "Plain, short, first person. One business owner to another.",
  industry_peer: "Sounds like someone who knows medcom work; uses its terms where natural.",
};
export const isVoice = (v: unknown): v is Voice => v === "founder_to_founder" || v === "industry_peer";
export const defaultVoice = (r: Reader): Voice => (r === "founder" ? "founder_to_founder" : "industry_peer");

// §2 Who we email: medcom agencies with 10 to 100 staff, in these regions. §11 spelling by region.
export const STAFF_RANGE = { min: 10, max: 100 };
export type Region = "south_east_asia" | "india" | "middle_east" | "us" | "uk" | "europe";
export type Spelling = "british" | "us";
export const REGIONS: Record<Region, { label: string; spelling: Spelling; countries: string[] }> = {
  south_east_asia: { label: "Singapore and South-East Asia", spelling: "british", countries: ["singapore", "sg", "malaysia", "my", "indonesia", "id", "thailand", "th", "vietnam", "viet nam", "vn", "philippines", "ph", "myanmar", "cambodia", "laos", "brunei"] },
  india: { label: "India", spelling: "british", countries: ["india", "in"] },
  middle_east: { label: "The Middle East", spelling: "british", countries: ["united arab emirates", "uae", "ae", "dubai", "abu dhabi", "saudi arabia", "ksa", "qatar", "qa", "bahrain", "bh", "kuwait", "kw", "oman", "om", "jordan", "jo", "lebanon", "lb", "egypt", "eg", "israel", "il"] },
  us: { label: "The US", spelling: "us", countries: ["united states", "united states of america", "usa", "us", "america"] },
  uk: { label: "The UK", spelling: "british", countries: ["united kingdom", "uk", "gb", "great britain", "england", "scotland", "wales", "northern ireland"] },
  europe: { label: "Europe", spelling: "british", countries: ["germany", "de", "france", "fr", "spain", "es", "italy", "it", "netherlands", "nl", "belgium", "be", "switzerland", "ch", "austria", "at", "ireland", "ie", "denmark", "dk", "sweden", "se", "norway", "no", "finland", "fi", "poland", "pl", "portugal", "pt", "czech republic", "czechia", "cz", "greece", "gr", "hungary", "hu", "romania", "ro", "luxembourg", "lu"] },
};
export function regionOf(country: string | null | undefined): Region | null {
  const c = country?.trim().toLowerCase().replace(/\.$/, "");
  if (!c) return null;
  for (const [key, r] of Object.entries(REGIONS) as [Region, (typeof REGIONS)[Region]][]) if (r.countries.includes(c)) return key;
  return null;
}
/** "11-50", "10 to 100", "45", "50+" -> [low, high]. Null when it can't be read. */
export function staffRange(size: string | null | undefined): [number, number] | null {
  const nums = (size ?? "").replace(/,/g, "").match(/\d+/g)?.map(Number) ?? [];
  if (!nums.length) return null;
  if (nums.length === 1) return /\+/.test(size ?? "") ? [nums[0], Infinity] : [nums[0], nums[0]];
  return [Math.min(nums[0], nums[1]), Math.max(nums[0], nums[1])];
}

// §1 / cover: the sequence. Word counts exclude greeting and signature.
export type Step = 1 | 2 | 3;
export const STEPS: Record<Step, { name: string; words: [number, number]; hardLimit: number; gapWorkingDays: number | null; gapDays: number | null }> = {
  1: { name: "the opening question", words: [50, 80], hardLimit: 90, gapWorkingDays: null, gapDays: null },
  2: { name: "a new angle", words: [40, 70], hardLimit: 70, gapWorkingDays: 3, gapDays: null },
  3: { name: "the short close", words: [25, 45], hardLimit: 45, gapWorkingDays: null, gapDays: 7 },
};

// §5 The reason clause about us in email 1. Must be true: the "confirmed" one only when the sender
// has confirmed the problem was a real part of the Neovation build.
export const ABOUT_US = {
  safe: "We built the internal system for Neovation, a medcom agency, so this is a question I keep coming back to.",
  confirmed: {
    billing_view: "We built the internal system for Neovation, a medcom agency, and seeing early what would be invoiced was a big part of the work.",
    pass_through: "We built the internal system for Neovation, a medcom agency, and keeping those costs out of the revenue figures was a big part of the work.",
    capacity: "We built the internal system for Neovation, a medcom agency, and seeing who is free before saying yes was a big part of the work.",
    rekeying: "We built the internal system for Neovation, a medcom agency, and entering a project once and carrying it through was a big part of the work.",
  } satisfies Record<Problem, string>,
};

// §12 Never write. Matched case-insensitively against subject and body.
export const NEVER_WRITE: { pattern: RegExp; why: string }[] = [
  { pattern: /\bimpressive\b|\bimpressed\b|love what you(?:'re| are) doing|great work|amazing/i, why: "Flattery" },
  { pattern: /love to connect|explore synerg|synergies|pick your brain|exchange ideas|quick question|reaching out|touch base/i, why: "Banned stock phrase" },
  { pattern: /\bdo you use\b|which (?:tool|software|system)s? do you|what (?:tool|software|system)s? do you/i, why: "Question about which tools they have" },
  { pattern: /\byou(?:'re| are) losing\b|\byou(?:'re| are) struggling\b|\byou have a problem\b|\byour (?:problem|issue|pain)\b/i, why: "Problem stated as fact" },
  { pattern: /\bI imagine\b|\bmust be (?:hard|difficult|painful|tough)\b|getting (?:hard|difficult)|which suggests|I bet\b|\bstruggl/i, why: "Problem guessed at" },
  { pattern: /\burgent\b|\bASAP\b|\bdon'?t miss\b|\blast chance\b|\bbefore it'?s too late\b|\blimited time\b|\bdeadline\b/i, why: "Fear, urgency or a fake deadline" },
  { pattern: /I hope (?:you are|you're|this finds you) well|hope all is well/i, why: "Greeting filler (§7)" },
  { pattern: /just following up|bumping this|did you see my (?:last )?email|circling back|following up on my/i, why: "Follow-up filler (§8)" },
];

// §5 The claim rule, for every email and reply.
export const CLAIM_RULES: { pattern: RegExp; why: string }[] = [
  { pattern: /\b(?:is|are|it'?s|now|already|currently)\s+(?:live|running|in production|launched)\b/i, why: "It is in final testing, never live or running" },
  { pattern: /\b(?:AI|A\.I\.|artificial intelligence|machine learning|GPT|LLM)\b/, why: "AI features are not built" },
  { pattern: /\bintegrat(?:es|ed|ion|ions)\b(?![^.]*\b(?:can build|planned)\b)/i, why: "Integrations are not built: say 'we can build this' or 'this is planned'" },
  { pattern: /\d+\s*%|\bROI\b|hours? (?:saved|a week|per week)|save[sd]?\s+\d+|\d+\s*x\s+(?:faster|more)|\bdoubl(?:e|ed) your\b/i, why: "No numbers or results: none have been measured" },
  { pattern: /[$£€₹]\s*\d|\bpric(?:e|es|ing)\b|\bper (?:month|seat|user|year)\b|\bsubscription\b|\bdiscount\b/i, why: "No pricing in the three emails" },
  { pattern: /\b(?:our|other) (?:clients|customers)\b|\bcustomers like\b|agencies (?:like yours )?(?:use|trust|rely on)|\btrusted by\b/i, why: "No other clients exist; never imply them" },
];

// §7 / §8 / §9: no meeting, call or demo request in the three emails.
export const MEETING_ASK = /\b(?:a|quick|short|brief) (?:call|chat|meeting|demo)\b|\bdemo\b|\b(?:15|20|30)[- ]?min(?:ute)?s?\b|\bcalendar\b|\bbook a\b|\bhop on\b|\bjump on\b|\bcatch up\b|\bschedule a\b/i;

// §1 Email 1: no product name, no features, no benefits.
export const PRODUCT_MENTION = /\bOxyn\b|\bBusiness OS\b|\bour (?:platform|product|software|tool|app)\b|\bfeatures?\b|\bdashboard\b/i;

// §11 No exclamation marks, emojis, bold or bullet points.
export const FORMATTING = /!|\*\*|__|^\s*[-*•]\s|\p{Extended_Pictographic}/mu;

// §11 Spelling by region: words that differ, as [british, us].
export const SPELLING_PAIRS: [string, string][] = [
  ["organise", "organize"], ["organisation", "organization"], ["prioritise", "prioritize"], ["realise", "realize"],
  // Only pairs where the other spelling is never right; "check", "license" and "program" are valid British words too.
  ["centre", "center"], ["colour", "color"], ["favour", "favor"], ["behaviour", "behavior"],
  ["analyse", "analyze"], ["travelling", "traveling"], ["cancelled", "canceled"],
  ["labour", "labor"], ["catalogue", "catalog"], ["optimise", "optimize"], ["specialise", "specialize"],
];

// §18 Keeping score.
export const SCORE_RULES = {
  judgePer: 100, // judge per hundred prospects
  reviewAfter: 300, // review after about 300 prospects
  compareMinimum: 300, // do not compare two wordings on fewer than several hundred sends each
  publishedReplyRange: [0.01, 0.05] as [number, number],
};

/** Words in a piece of text: runs of letters/digits, with apostrophes and hyphens inside a word. */
export const wordCount = (text: string) => (text.match(/[\p{L}\p{N}]+(?:['’-][\p{L}\p{N}]+)*/gu) ?? []).length;
