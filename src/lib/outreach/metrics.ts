/**
 * Evaluation metrics, from the rulebook's "Keeping score" (§18) plus the quality of the drafts themselves.
 *  - Quality: how often a filled template passes every guardrail first time, and which rules fail most.
 *  - Outcome: reply rate per hundred prospects, by problem, voice, reader, region, template and step.
 * Sample-size rules from §18: judge per hundred prospects, review after ~300, and never compare two
 * wordings on fewer than several hundred sends each.
 */
import { SCORE_RULES } from "./rulebook";

export type DraftFact = {
  leadId: string;
  step: number;
  problem: string | null;
  voice: string;
  reader: string;
  region: string | null;
  templateKey: string;
  ready: boolean;
  passed: number;
  total: number;
  failed: string[];
  /** An email with this step went to the lead after the draft was made. */
  sent: boolean;
  /** The lead replied (stage set, or a reply logged) after the draft was sent. */
  replied: boolean;
};

export type Rate = { prospects: number; sends: number; replies: number; replyRate: number | null; per100: number | null; verdict: string };

function verdict(prospects: number): string {
  if (prospects === 0) return "No sends yet.";
  if (prospects < SCORE_RULES.judgePer) return `Too few to judge: ${prospects} prospects; judge per ${SCORE_RULES.judgePer} (§18).`;
  if (prospects < SCORE_RULES.reviewAfter) return `Early read: review after about ${SCORE_RULES.reviewAfter} prospects (§18).`;
  return "Enough to review. Change one thing at a time (§18).";
}

function rate(rows: DraftFact[]): Rate {
  const sentRows = rows.filter((r) => r.sent);
  const prospects = new Set(sentRows.map((r) => r.leadId)).size;
  const replied = new Set(sentRows.filter((r) => r.replied).map((r) => r.leadId)).size;
  const replyRate = prospects ? replied / prospects : null;
  return { prospects, sends: sentRows.length, replies: replied, replyRate, per100: replyRate === null ? null : Math.round(replyRate * 1000) / 10, verdict: verdict(prospects) };
}

const by = (rows: DraftFact[], key: (r: DraftFact) => string | null) => {
  const groups = new Map<string, DraftFact[]>();
  for (const r of rows) {
    const k = key(r) ?? "unknown";
    groups.set(k, [...(groups.get(k) ?? []), r]);
  }
  return Object.fromEntries([...groups].map(([k, g]) => [k, rate(g)]));
};

/**
 * One send per lead and step, credited to the last draft made before it went out (rows come oldest
 * first). Earlier drafts for the same email stay in the quality numbers but are not sends.
 */
function creditSends(rows: DraftFact[]): DraftFact[] {
  const last = new Map<string, number>();
  rows.forEach((r, i) => r.sent && last.set(`${r.leadId}:${r.step}`, i));
  return rows.map((r, i) => (r.sent && last.get(`${r.leadId}:${r.step}`) !== i ? { ...r, sent: false, replied: false } : r));
}

export function outreachMetrics(all: DraftFact[]) {
  const rows = creditSends(all);
  const failures = new Map<string, number>();
  for (const r of rows) for (const f of r.failed) failures.set(f, (failures.get(f) ?? 0) + 1);
  const overall = rate(rows);
  const [lo, hi] = SCORE_RULES.publishedReplyRange;
  const breakdown = {
    problem: by(rows.filter((r) => r.step === 1), (r) => r.problem),
    voice: by(rows, (r) => r.voice),
    reader: by(rows, (r) => r.reader),
    region: by(rows, (r) => r.region),
    template: by(rows, (r) => r.templateKey),
    step: by(rows, (r) => String(r.step)),
  };
  const comparable = (group: Record<string, Rate>) =>
    Object.values(group).filter((g) => g.sends >= SCORE_RULES.compareMinimum).length >= 2
      ? "Enough sends to compare."
      : `Not comparable yet: each option needs several hundred sends (${SCORE_RULES.compareMinimum}+); a gap now is likely luck (§18).`;
  return {
    quality: {
      drafts: rows.length,
      readyFirstTime: rows.length ? Math.round((rows.filter((r) => r.ready).length / rows.length) * 1000) / 10 : null,
      averageChecksPassed: rows.length ? Math.round((rows.reduce((s, r) => s + r.passed / Math.max(1, r.total), 0) / rows.length) * 1000) / 10 : null,
      mostFailed: [...failures].sort((a, b) => b[1] - a[1]).slice(0, 5).map(([check, count]) => ({ check, count })),
    },
    outcome: {
      ...overall,
      benchmark: `Published cold reply rates run from under ${lo * 100}% to about ${hi * 100}% (§18); none cover medcom agencies.`,
      position: overall.per100 === null ? null : overall.per100 < lo * 100 ? "below the published range" : overall.per100 > hi * 100 ? "above the published range" : "within the published range",
    },
    breakdown,
    comparisons: Object.fromEntries(Object.entries(breakdown).map(([k, g]) => [k, comparable(g)])),
  };
}
