import type { CSSProperties } from "react";
import { ChartCard, ChartEmpty, ChartFoot, FOLLOW_UP, StackBar, followUpSlices } from "@/components/charts";
import { FEW, FOLLOW_UP_ORDER, neededFollowUp, rateText, type FollowUpOutcome, type FollowUpTally } from "@/lib/insights-analysis";

const reminders = (n: number) => (n === 1 ? "reminder" : "reminders");

/**
 * When a follow-up reminder comes due, does the follow-up go out, and on time?
 * (The app does not record opens or replies, so this measures what the team did, not what the recipient did.)
 * A headline share, one bar split by what happened, and a list that names each part with its count.
 * `whose` is "your", "Meera's" or "everyone's".
 */
export function FollowThrough({ tally, whose, empty }: { tally: FollowUpTally; whose: string; empty: string }) {
  const { due, onTime, late, recent, medianDaysLate } = tally;
  const note = `Reminders on ${whose} emails that came due in the last 30 days, and what happened next`;

  if (due === 0) {
    return (
      <ChartCard title="Follow-ups that came due" note={note}>
        <ChartEmpty>
          {recent > 0
            ? `${recent} ${reminders(recent)} came due in the last 2 days. ${recent === 1 ? "It shows" : "They show"} here once ${recent === 1 ? "its" : "their"} on-time window has passed.`
            : empty}
        </ChartEmpty>
      </ChartCard>
    );
  }

  const followed = onTime + late;
  // Reminders closed as "no follow-up needed" are a decision, not a miss, so they are left out of the share's base.
  const needed = neededFollowUp(tally);
  // rateText, not a bare percent: it never rounds 199 of 200 up to "100%", and gives null below FEW.
  const share = rateText(followed, needed);
  const hints: Record<FollowUpOutcome, string> = {
    onTime: "within 2 days of the reminder",
    late: medianDaysLate !== null ? `typically ${medianDaysLate} days after the reminder` : "2 or more days after the reminder",
    waiting: "nothing has gone out yet",
    closed: "marked as no follow-up needed",
  };

  const foot = [
    needed > 0 && needed < FEW ? `Only ${needed} needed a follow-up, too few to read as a rate.` : "",
    recent > 0
      ? `${recent} more came due in the last 2 days. ${recent === 1 ? "It's" : "They're"} left out until ${recent === 1 ? "its" : "their"} on-time window has passed, so the shares stay fair.`
      : "",
  ]
    .filter(Boolean)
    .join(" ");

  return (
    <ChartCard title="Follow-ups that came due" note={note}>
      <p className="ins-headline">
        {needed === 0 ? (
          <>
            <b>{due} of {due}</b> <span>closed as no follow-up needed</span>
          </>
        ) : share !== null ? (
          <>
            <b>{share}</b> <span>followed up · {followed} of {needed} that needed one</span>
          </>
        ) : (
          <>
            <b>{followed} of {needed}</b> <span>followed up, of those that needed one</span>
          </>
        )}
      </p>

      <StackBar slices={followUpSlices(tally)} label={`What happened to ${due} follow-up ${reminders(due)}`} />

      <ul className="ins-outcomes">
        {FOLLOW_UP_ORDER.map((k) => (
          <li key={k}>
            <i style={{ "--c": FOLLOW_UP[k].color } as CSSProperties} aria-hidden="true" />
            <span className="ins-outcome-text">
              <span className="ins-outcome-label">{FOLLOW_UP[k].label}</span>
              <span className="ins-outcome-hint">{hints[k]}</span>
            </span>
            <b className="ins-outcome-n">{tally[k]}</b>
            <span className="ins-outcome-p">{rateText(tally[k], due) ?? ""}</span>
          </li>
        ))}
      </ul>

      {foot && <ChartFoot>{foot}</ChartFoot>}
    </ChartCard>
  );
}
