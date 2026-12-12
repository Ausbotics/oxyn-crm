import { LEAD_HOLD_DAYS } from "@/lib/leads";
import { Chest } from "./LeadIcons";
import { nf } from "./lead-format";

export const WEEKLY_GOAL = 5;

export function LeadHero({ open, doneThisWeek, showGoal }: { open: number; doneThisWeek: number; showGoal: boolean }) {
  const goalPct = Math.min(100, Math.round((doneThisWeek / WEEKLY_GOAL) * 100));
  const shown = Math.min(doneThisWeek, WEEKLY_GOAL);
  return (
    <section className="a-block a-c-green lq-hero" aria-label="Leads overview" data-tour="leads-hero">
      <div className="lq-hero-text">
        <h1 className="a-title a-title-xl">Leads</h1>
        <p>
          {nf(open)} {open === 1 ? "lead is" : "leads are"} free to email. Press Email on one and it&apos;s yours for {LEAD_HOLD_DAYS} days, so nobody else writes to them.
        </p>
      </div>
      {showGoal && (
        <div className="lq-goal">
          <span className="lq-goal-title">Contact {WEEKLY_GOAL} leads this week</span>
          <div className="lq-goal-line">
            <div
              className="a-bar"
              role="progressbar"
              aria-valuemin={0}
              aria-valuemax={WEEKLY_GOAL}
              aria-valuenow={shown}
              aria-label="Leads contacted this week"
              style={{ flex: 1, ["--a-fill" as string]: "#fff" }}
            >
              <span className="a-bar-fill" style={{ width: `${goalPct}%` }} />
            </div>
            <span className="lq-goal-count" aria-hidden="true">
              {shown} / {WEEKLY_GOAL}
            </span>
            <Chest done={doneThisWeek >= WEEKLY_GOAL} />
          </div>
        </div>
      )}
    </section>
  );
}
