import Link from "next/link";
import type { LeadRecord } from "@/lib/leads";
import { TrackButton } from "@/components/TrackEmail";
import { Check } from "./LeadIcons";
import { holdLeft } from "./lead-format";

export function LeadQuests({ held }: { held: LeadRecord[] }) {
  if (held.length === 0) {
    return (
      <section className="a-section lq-quests" aria-label="Your quests in progress" data-tour="leads-quest">
        <div className="a-section-head">
          <h2 className="a-title a-title-lg">Your quests in progress</h2>
          <span className="lq-quests-n">
            0<span className="sr-only"> leads in progress</span>
          </span>
        </div>
        <div className="lq-quest-empty">
          <p className="a-row-title">No quest in progress</p>
          <p>Pick an open lead below and email them. It shows up here until the email is sent.</p>
        </div>
      </section>
    );
  }
  return (
    <section className="a-section lq-quests" aria-label="Your quest in progress" data-tour="leads-quest">
      <div className="a-section-head">
        <h2 className="a-title a-title-lg">{held.length === 1 ? "Your quest in progress" : "Your quests in progress"}</h2>
        <span className="lq-quests-n">
          {held.length}
          <span className="sr-only"> {held.length === 1 ? "lead" : "leads"} in progress</span>
        </span>
      </div>
      <div className="lq-quest-list" role="region" tabIndex={0} aria-label="Leads you are writing to">
      {held.map((h) => (
        <div className="a-card lq-quest" key={h.id}>
          <div className="lq-quest-main">
            <div className="lq-quest-top">
              <Link href={`/leads/${h.id}`} className="a-row-title lq-quest-name" title={h.name || h.email}>
                {h.name || h.email}
              </Link>
              <span className="a-cap lq-left">{holdLeft(h.heldAt)}</span>
            </div>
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
          </div>
          {h.emailId ? (
            <Link href={`/emails/${h.emailId}`} className="a-btn">
              Finish draft
            </Link>
          ) : (
            <TrackButton
              lead={{ id: h.id, email: h.email, name: h.name ?? null, company: h.company ?? null, title: h.title ?? null, city: h.city ?? null, country: h.country ?? null, industry: h.industry ?? null }}
              className="a-btn"
            >
              Email
            </TrackButton>
          )}
        </div>
      ))}
      </div>
    </section>
  );
}
