import { LEAD_HOLD_MS } from "@/lib/leads";
import type { DueFollowUpRecord, LeadTakenRecord } from "@/server/repositories/contracts/insights";

const DAY = 86_400_000;

export const FEW = 5;

export const ON_TIME_MS = 2 * DAY;

export const SETTLE_MS = ON_TIME_MS;

export const FRESH_MS = 3 * DAY;

export function percent(part: number, whole: number): number | null {
  if (!whole || !Number.isFinite(part) || !Number.isFinite(whole)) return null;
  return Math.round((part / whole) * 100);
}

export function rateText(part: number, whole: number): string | null {
  if (whole < FEW) return null;
  const p = percent(part, whole);
  if (p === null) return null;
  if (p === 0 && part > 0) return "<1%";
  if (p === 100 && part < whole) return ">99%";
  return `${p}%`;
}

export type LeadPipeline = {
  taken: number;
  holding: number;
  lapsed: number;
  contacted: number;
  followedUp: number;
  notDueYet: number;
  closedNoFollowUp: number;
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
      out.holding++;
    } else {
      out.lapsed++;
    }
  }
  out.dueForFollowUp = out.contacted - out.notDueYet - out.closedNoFollowUp;
  return out;
}

export type FollowUpOutcome = "onTime" | "late" | "waiting" | "closed";

export const FOLLOW_UP_ORDER: FollowUpOutcome[] = ["onTime", "late", "waiting", "closed"];

export function followUpOutcome(r: DueFollowUpRecord): FollowUpOutcome {
  if (r.nextSentAt) return r.nextSentAt.getTime() - r.dueAt.getTime() < ON_TIME_MS ? "onTime" : "late";
  if (r.done && !r.nextWritten) return "closed";
  return "waiting";
}

export type FollowUpTally = {
  due: number;
  onTime: number;
  late: number;
  waiting: number;
  closed: number;
  medianDaysLate: number | null;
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

export const neededFollowUp = (t: FollowUpTally): number => t.due - t.closed;

export const followedUpShare = (t: FollowUpTally): number | null => {
  const needed = neededFollowUp(t);
  return needed > 0 ? (t.onTime + t.late) / needed : null;
};

export type PersonFollowThrough = { id: string; name: string; admin: boolean; tally: FollowUpTally };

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
  const band = (t: FollowUpTally) => (neededFollowUp(t) >= FEW ? 0 : t.due > 0 ? 1 : 2);
  return out.sort((a, b) => {
    const ba = band(a.tally);
    const bb = band(b.tally);
    if (ba !== bb) return ba - bb;
    if (ba === 0) {
      const fa = followedUpShare(a.tally) ?? 0;
      const fb = followedUpShare(b.tally) ?? 0;
      if (fa !== fb) return fb - fa;
      const oa = a.tally.onTime / neededFollowUp(a.tally);
      const ob = b.tally.onTime / neededFollowUp(b.tally);
      if (oa !== ob) return ob - oa;
    }
    if (a.tally.due !== b.tally.due) return b.tally.due - a.tally.due;
    return a.name.localeCompare(b.name);
  });
}
