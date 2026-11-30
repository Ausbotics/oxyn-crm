/* Stamps. See game.ts for the whole set. Nothing here reads the database. */

// ---------- Stamps ----------

/** Everything the stamps look at, for one person. All time unless the name says otherwise. */
export type StampFacts = {
  /** Emails marked sent. */
  sent: number;
  /** Sent emails that were for a lead from the lead list. */
  leadEmails: number;
  /** Longest streak in the last 90 days (worked out in the browser). */
  bestStreak90: number;
};

export type Stamp = {
  id: string;
  /** What is written inside the seal: a short number or two letters. */
  mark: string;
  name: string;
  /** One line: how to earn it. */
  how: string;
  /** How far along: `have` of `need`. Earned when have >= need. */
  progress: (f: StampFacts) => { have: number; need: number; unit?: string };
};

const count = (have: number, need: number, unit?: string) => ({ have: Math.min(have, need), need, unit });

export const STAMPS: Stamp[] = [
  { id: "first-email", mark: "1st", name: "First email", how: "Log your first sent email.", progress: (f) => count(f.sent, 1, "sent") },
  { id: "first-lead", mark: "Ld", name: "First lead", how: "Send your first email to a lead from the lead list.", progress: (f) => count(f.leadEmails, 1, "leads") },
  { id: "sent-10", mark: "10", name: "Ten sent", how: "Log 10 sent emails.", progress: (f) => count(f.sent, 10, "sent") },
  { id: "streak-5", mark: "5d", name: "Full week", how: "Send an email on 5 working days in a row.", progress: (f) => count(f.bestStreak90, 5, "days") },
  { id: "leads-10", mark: "10L", name: "Ten leads", how: "Send emails to 10 leads from the lead list.", progress: (f) => count(f.leadEmails, 10, "leads") },
  { id: "sent-50", mark: "50", name: "Fifty sent", how: "Log 50 sent emails.", progress: (f) => count(f.sent, 50, "sent") },
  { id: "streak-10", mark: "10d", name: "Two full weeks", how: "Send an email on 10 working days in a row.", progress: (f) => count(f.bestStreak90, 10, "days") },
  { id: "sent-100", mark: "100", name: "A hundred sent", how: "Log 100 sent emails.", progress: (f) => count(f.sent, 100, "sent") },
];

export function earned(stamp: Stamp, f: StampFacts): boolean {
  const p = stamp.progress(f);
  return p.have >= p.need;
}

export function earnedCount(f: StampFacts): number {
  return STAMPS.filter((s) => earned(s, f)).length;
}

/** A stamp still to earn, with how far along it is. */
export type NextStamp = { stamp: Stamp; have: number; need: number; unit?: string };

/** The stamps a person has, in the order they are listed. */
export function earnedStamps(f: StampFacts): Stamp[] {
  return STAMPS.filter((s) => earned(s, f));
}

/** The next stamps to aim for: closest to done first, then in list order. */
export function nextStamps(f: StampFacts, n = 3): NextStamp[] {
  return STAMPS.filter((s) => !earned(s, f))
    .map((stamp, i) => ({ stamp, i, ...stamp.progress(f) }))
    .sort((a, b) => b.have / b.need - a.have / a.need || a.i - b.i)
    .slice(0, n)
    .map(({ stamp, have, need, unit }) => ({ stamp, have, need, unit }));
}

