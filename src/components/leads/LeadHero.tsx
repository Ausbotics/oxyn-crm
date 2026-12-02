import { LEAD_HOLD_DAYS } from "@/lib/leads";
import { Chest } from "./LeadIcons";
import { nf } from "./lead-format";

export const WEEKLY_GOAL = 5;

/** The green banner: open quests, and (once there are leads) this week's goal bar. */
export function LeadHero({ open, doneThisWeek, showGoal }: { open: number; doneThisWeek: number; showGoal: boolean }) {
  const goalPct = Math.min(100, Math.round((doneThisWeek / WEEKLY_GOAL) * 100));
  const shown = Math.min(doneThisWeek, WEEKLY_GOAL);
  return (
    <section className="a-block a-c-green lq-hero" aria-label="Lead quests" data-tour="leads-hero">
      <div className="lq-hero-top">
        <div className="lq-hero-text">
          <span className="a-cap lq-pill">
            {nf(open)} open {open === 1 ? "quest" : "quests"}
          </span>
          <h1 className="a-title a-title-xl">Lead quests</h1>
          <p>Pick a lead and press Email. It&apos;s yours for {LEAD_HOLD_DAYS} days, so nobody else on the team emails them.</p>
        </div>
        <svg className="lq-hero-art" width="74" height="66" viewBox="0 0 74 66" aria-hidden="true">
          <rect x="4" y="12" width="66" height="48" rx="8" fill="#ffffff" />
          <path d="M6 16 37 38 68 16" fill="none" stroke="#2fa65a" strokeWidth="5" strokeLinecap="round" strokeLinejoin="round" />
          <circle cx="62" cy="12" r="10" fill="#f5c000" />
          <path d="M62 7v10M57 12h10" stroke="#8a5a00" strokeWidth="3" strokeLinecap="round" />
        </svg>
      </div>
      {showGoal && (
        <div className="a-card lq-goal">
          <span className="lq-goal-title">Contact {WEEKLY_GOAL} leads this week</span>
          <div className="lq-goal-line">
            <div
              className="a-bar"
              role="progressbar"
              aria-valuemin={0}
              aria-valuemax={WEEKLY_GOAL}
              aria-valuenow={shown}
              aria-label="Leads contacted this week"
              style={{ flex: 1, ["--a-fill" as string]: "var(--a-green)" }}
            >
              <span className="a-bar-fill" style={{ width: `${goalPct}%` }} />
            </div>
            {/* Beside the bar, not on it: a count laid over the bar sits half on green and half on grey, and no one colour reads on both. */}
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
