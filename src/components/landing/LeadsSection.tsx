import { Ink } from "./Ink";
import { LeadHold } from "./LeadHold";

export function LeadsSection() {
  return (
    <section id="leads" className="ld-section ld-band" aria-labelledby="leads-title">
      <div className="ld-wrap ld-leads-in">
        <div className="ld-leads-copy">
          <h2 id="leads-title" className="ld-h2">
            <span className="ld-line">One lead list.</span> <span className="ld-line">One person per lead.</span>
          </h2>
          <p className="ld-lead">
            Pick a lead and press Email. It is held for you for 2 days, so nobody else on the team writes to them. Once you have
            sent your email, the lead is marked contacted and locked.
          </p>
          <p className="ld-body">
            If a held lead is never emailed, it frees itself after 2 days. Only an admin can unlock a contacted one. Add leads
            one at a time, or bring in a whole list from a spreadsheet.
          </p>
          <Ink name="people" className="ld-ink-leads" />
        </div>
        <div className="ld-leads-fig">
          <LeadHold />
        </div>
      </div>
    </section>
  );
}
