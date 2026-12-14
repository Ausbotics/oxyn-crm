/**
 * Rulebook wording the mapping puts into an email's content for one problem (§5, §7, §8).
 * There are no built-in outreach templates: emails are only ever written from the team's own saved templates.
 */
import type { Problem } from "./rulebook";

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

/** Email 2's optional line: a guess about the work, about the services they list. */
export const workLine = (problem: Problem) => `With {{service_phrase}}, I'd guess ${WORK_GUESS[problem].replace(/^so I'd guess /, "")}.`;
