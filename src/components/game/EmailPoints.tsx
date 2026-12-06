import { POINTS_MAX, emailPointSteps, pointsForEmail, type EmailOutcome } from "@/lib/game";
import { PointChip } from "./PointChip";

function StepMark({ earned }: { earned: boolean }) {
  return (
    <svg className={`gb-step-mark${earned ? " on" : ""}`} viewBox="0 0 24 24" width="18" height="18" fill="none" aria-hidden="true" focusable="false">
      <circle cx="12" cy="12" r="9.5" pathLength={32} />
      {earned && <path className="gb-step-tick" d="M8 12.4l2.9 2.9L16.2 9.4" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" />}
    </svg>
  );
}

export function EmailPoints({ status, forLead, owner }: { status: EmailOutcome; forLead: boolean; owner?: string }) {
  const steps = emailPointSteps(status, forLead);
  const got = pointsForEmail(status, forLead);
  return (
    <section className="card gb-email" aria-labelledby="points-heading">
      <div className="card-head">
        <h2 id="points-heading">Points from this email</h2>
        {owner && <span className="aside">{owner}&apos;s points</span>}
      </div>
      <ul className="gb-steps">
        {steps.map((s) => (
          <li key={s.key} className={`gb-k-${s.key}${s.earned ? " on" : ""}`}>
            <StepMark earned={s.earned} />
            <span className="gb-step-label">
              {s.label}
              {s.earned && <span className="sr-only">, earned</span>}
            </span>
            <PointChip points={s.points} earned={s.earned} kind={s.key} />
          </li>
        ))}
      </ul>
      <div className="gb-total">
        <p className="gb-total-line">
          <b className="num">
            {got} of {POINTS_MAX}
          </b>{" "}
          points
        </p>
        <div className="gb-seg" role="progressbar" aria-label="Points from this email" aria-valuemin={0} aria-valuemax={POINTS_MAX} aria-valuenow={got}>
          {steps.map((s) => (
            <span key={s.key} className={`gb-k-${s.key}${s.earned ? " on" : ""}`} style={{ flexGrow: s.points }} />
          ))}
        </div>
      </div>
    </section>
  );
}
