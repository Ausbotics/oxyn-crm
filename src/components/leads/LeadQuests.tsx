import Link from "next/link";
import type { LeadRecord } from "@/lib/leads";
import { Check } from "./LeadIcons";
import { hue, leftMs, span } from "./lead-format";

/** The leads this person is writing to right now, with how long each hold has left. */
export function LeadQuests({ held }: { held: LeadRecord[] }) {
  if (held.length === 0) return null;
  return (
    <section className="a-section" aria-label="Your quest in progress" data-tour="leads-quest">
      <div className="a-section-head">
        <h2 className="a-title a-title-lg">{held.length === 1 ? "Your quest in progress" : "Your quests in progress"}</h2>
      </div>
      {held.map((h) => (
        <div className="a-card lq-quest" key={h.id}>
          <span className={`a-avatar ${hue(h.id)}`} aria-hidden="true">
            {(h.name || h.email).trim()[0]?.toUpperCase() ?? "?"}
          </span>
          <div className="lq-quest-main">
            <span className="a-row-title">
              {h.name || h.email}
              {(h.title || h.company) && <span className="lq-quest-sub"> · {[h.title, h.company].filter(Boolean).join(", ")}</span>}
            </span>
            <ol className="lq-steps">
              <li className="lq-done">
                <span className="lq-dot">
                  <Check />
                </span>
                Picked
              </li>
              <li className="lq-line" aria-hidden="true" />
              <li className="lq-now" aria-current="step">
                <span className="lq-dot" />
                Sent
              </li>
            </ol>
            <span className="a-cap lq-left">{span(leftMs(h.heldAt))} left</span>
          </div>
          {h.emailId && (
            <Link href={`/emails/${h.emailId}`} className="a-btn a-c-orange">
              Finish draft
            </Link>
          )}
        </div>
      ))}
    </section>
  );
}
