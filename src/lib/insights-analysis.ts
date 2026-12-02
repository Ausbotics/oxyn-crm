/*
 * The Insights analyses, worked out from plain records (no database, safe on the server or in the browser).
 *
 *  - Lead pipeline: leads taken from the list in the last 30 days, and how far each got
 *    (taken -> emailed -> followed up), with the ones whose hold ran out without an email.
 *  - Follow-through: the follow-up reminders that came due, and what happened to each
 *    (sent on time, sent late, closed without a follow-up, or still not followed up).
 *
 * The app no longer records what a recipient does (opens, clicks), so nothing here measures replies or opens:
 * only what the team itself did. Every number comes with its count, and small counts are never turned into rates.
 */
import { LEAD_HOLD_MS } from "@/lib/leads";
import type { DueFollowUpRecord, LeadTakenRecord } from "@/server/repositories/contracts/insights";

const DAY = 86_400_000;

/** Below this many, show "3 of 4" and no percentage: a rate from a handful says more about luck than habit. */
export const FEW = 5;

/**
 * A follow-up is on time when it goes out within 2 days (48 hours) of its reminder coming due. Earlier counts as on time too.
 * (A reminder picked by hand falls at the start of the chosen day; an automatic one at the send time plus the person's gap.)
 */
export const ON_TIME_MS = 2 * DAY;

/** Reminders that came due this recently are still inside their on-time window, so they are kept out of the rates. */
export const SETTLE_MS = ON_TIME_MS;

/**
 * An emailed lead with no reminder ahead of it isn't counted as due a follow-up until this long after it was emailed
 * (the app's default reminder gap), so a lead emailed an hour ago never reads as "not followed up".
 */
export const FRESH_MS = 3 * DAY;

/** A share as a whole percent, or null when there is nothing to divide by. Never NaN. */
export function percent(part: number, whole: number): number | null {
  if (!whole || !Number.isFinite(part) || !Number.isFinite(whole)) return null;
  return Math.round((part / whole) * 100);
}

/** "84%" when the base is big enough to read as a rate, otherwise null (show "x of y" alone). */
export function rateText(part: number, whole: number): string | null {
  if (whole < FEW) return null;
  const p = percent(part, whole);
  if (p === null) return null;
  if (p === 0 && part > 0) return "<1%";
  if (p === 100 && part < whole) return ">99%";
  return `${p}%`;
}

/* ---------- Lead pipeline ---------- */

export type LeadPipeline = {
  /** Leads taken (held) in the window. */
  taken: number;
  /** Taken, not emailed yet, and the hold is still live. */
  holding: number;
  /** Taken, but the hold ran out without an email (the lead went back to the list). */
  lapsed: number;
  /** Emailed: the email was marked sent. */
  contacted: number;
  /** Emailed and a later email of the chain was sent. */
  followedUp: number;
  /** Emailed, not followed up, and not late yet: its reminder is still ahead, or it was emailed in the last FRESH_MS. */
  notDueYet: number;
  /** Emailed, not followed up, and its reminder was closed on purpose ("no follow-up needed"). Not held against anyone. */
  closedNoFollowUp: number;
  /**
   * Emailed leads that were due a follow-up: contacted, minus the ones not due yet and the ones closed on purpose.
   * The base for the follow-up rate. An emailed lead with no reminder at all counts once it is FRESH_MS old:
   * from where a team lead sits, a lead emailed once and never again is a dropped lead, reminder or not.
   */
  dueForFollowUp: number;
};

export function leadPipeline(rows: LeadTakenRecord[], now: number): LeadPipeline {
  const out: LeadPipeline = { taken: 0, holding: 0, lapsed: 0, contacted: 0, followedUp: 0, notDueYet: 0, closedNoFollowUp: 0, dueForFollowUp: 0 };
  for (const r of rows) {
    out.taken++;
    if (r.contactedAt) {
      out.contacted++;
      if (r.followedUp) out.followedUp++;
      else if (r.reminderClosed) out.closedNoFollowUp++;
      else if (r.followUpNotDue || now - r.contactedAt.getTime() < FRESH_MS) out.notDueYet++;
    } else if (now - r.heldAt.getTime() < LEAD_HOLD_MS) {
      // The same rule as leadState() in src/lib/leads.ts.
      out.holding++;
    } else {
      out.lapsed++;
    }
  }
  out.dueForFollowUp = out.contacted - out.notDueYet - out.closedNoFollowUp;
  return out;
}

/* ---------- Follow-through on reminders ---------- */

export type FollowUpOutcome = "onTime" | "late" | "waiting" | "closed";

/** The order the outcomes are drawn and listed in: best first, then the ones that need a look, then the neutral one. */
export const FOLLOW_UP_ORDER: FollowUpOutcome[] = ["onTime", "late", "waiting", "closed"];

export function followUpOutcome(r: DueFollowUpRecord): FollowUpOutcome {
  if (r.nextSentAt) return r.nextSentAt.getTime() - r.dueAt.getTime() < ON_TIME_MS ? "onTime" : "late";
  // Written but not sent yet still counts as not followed up: nothing has gone out.
  if (r.done && !r.nextWritten) return "closed";
  return "waiting";
}

export type FollowUpTally = {
  /** Reminders that came due and are past their on-time window: the base for the outcome shares (see neededFollowUp for "followed up"). */
  due: number;
  onTime: number;
  late: number;
  waiting: number;
  closed: number;
  /** Middle value of "days after the reminder" for the late ones, whole days; null when fewer than 3 were late. */
  medianDaysLate: number | null;
  /** Reminders that came due in the last 2 days: still inside their on-time window, so not counted above. */
  recent: number;
};

export const emptyTally = (): FollowUpTally => ({ due: 0, onTime: 0, late: 0, waiting: 0, closed: 0, medianDaysLate: null, recent: 0 });

export function tallyFollowUps(rows: DueFollowUpRecord[], now: number): FollowUpTally {
  const t = emptyTally();
  const lateDays: number[] = [];
  for (const r of rows) {
    if (now - r.dueAt.getTime() < SETTLE_MS) {
      t.recent++;
      continue;
    }
    t.due++;
    const o = followUpOutcome(r);
    t[o]++;
    if (o === "late" && r.nextSentAt) lateDays.push((r.nextSentAt.getTime() - r.dueAt.getTime()) / DAY);
  }
  if (lateDays.length >= 3) {
    lateDays.sort((a, b) => a - b);
    const mid = lateDays.length >> 1;
    const median = lateDays.length % 2 ? lateDays[mid] : (lateDays[mid - 1] + lateDays[mid]) / 2;
    t.medianDaysLate = Math.max(2, Math.round(median));
  }
  return t;
}

/**
 * Reminders that needed a follow-up: the ones that came due, minus the ones closed on purpose ("no follow-up needed").
 * The base for every "followed up" share, so closing a reminder for a good reason is never held against anyone.
 */
export const neededFollowUp = (t: FollowUpTally): number => t.due - t.closed;

/** Follow-ups that went out (on time or late), as a share of the reminders that needed one. Null when none did. */
export const followedUpShare = (t: FollowUpTally): number | null => {
  const needed = neededFollowUp(t);
  return needed > 0 ? (t.onTime + t.late) / needed : null;
};

export type PersonFollowThrough = { id: string; name: string; admin: boolean; tally: FollowUpTally };

/**
 * One tally per person, sorted so the comparison is fair:
 * people with at least FEW reminders that needed a follow-up first (most followed up first, then most on time, then most due),
 * then people with only a few (most due first), then people with none due (by name).
 */
export function followThroughByPerson(
  people: { id: string; name: string; role: "admin" | "user" }[],
  rows: DueFollowUpRecord[],
  now: number,
): PersonFollowThrough[] {
  const byOwner = new Map<string, DueFollowUpRecord[]>();
  for (const r of rows) {
    const list = byOwner.get(r.ownerId);
    if (list) list.push(r);
    else byOwner.set(r.ownerId, [r]);
  }
  const out = people.map((p) => ({ id: p.id, name: p.name, admin: p.role === "admin", tally: tallyFollowUps(byOwner.get(p.id) ?? [], now) }));
  // The sample behind each share is what needed a follow-up, so that decides who has enough to compare.
  const band = (t: FollowUpTally) => (neededFollowUp(t) >= FEW ? 0 : t.due > 0 ? 1 : 2);
  return out.sort((a, b) => {
    const ba = band(a.tally);
    const bb = band(b.tally);
    if (ba !== bb) return ba - bb;
    if (ba === 0) {
      const fa = followedUpShare(a.tally) ?? 0;
      const fb = followedUpShare(b.tally) ?? 0;
      if (fa !== fb) return fb - fa;
      // Band 0 means at least FEW needed one, so these never divide by zero.
      const oa = a.tally.onTime / neededFollowUp(a.tally);
      const ob = b.tally.onTime / neededFollowUp(b.tally);
      if (oa !== ob) return ob - oa;
    }
    if (a.tally.due !== b.tally.due) return b.tally.due - a.tally.due;
    return a.name.localeCompare(b.name);
  });
}
