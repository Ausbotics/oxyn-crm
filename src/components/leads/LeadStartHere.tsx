import { AddLead } from "./AddLead";
import { ImportLeads, SampleLink } from "./ImportLeads";
import type { LeadSuggestions } from "./LeadFields";
import { LEAD_HOLD_DAYS } from "@/lib/leads";

const STEPS = [
  { n: 1, c: "a-c-blue", title: "Put your leads in one list", text: "The people your team wants to email. Add them one by one, or bring a whole spreadsheet in." },
  { n: 2, c: "a-c-orange", title: "Pick one and press Email", text: `It's yours for ${LEAD_HOLD_DAYS} days, so nobody else on the team writes to the same person.` },
  { n: 3, c: "a-c-green", title: "Send it from your Gmail", text: "Once you log it as sent, the lead shows as contacted and you get your points." },
];

/** A brand-new organization's list: what leads are, and the two ways to add them. */
export function LeadStartHere({ suggestions }: { suggestions: LeadSuggestions }) {
  return (
    <section className="a-card lq-start" aria-labelledby="lq-start-title" data-tour="leads-start">
      <svg className="lq-start-art" width="88" height="72" viewBox="0 0 88 72" aria-hidden="true">
        <rect x="6" y="10" width="62" height="54" rx="10" fill="var(--a-blue-wash)" />
        <rect x="16" y="22" width="30" height="6" rx="3" fill="var(--a-blue)" />
        <rect x="16" y="34" width="42" height="6" rx="3" fill="var(--a-blue-line)" />
        <rect x="16" y="46" width="24" height="6" rx="3" fill="var(--a-blue-line)" />
        <circle cx="68" cy="18" r="14" fill="var(--a-green)" />
        <path d="M68 11v14M61 18h14" stroke="#fff" strokeWidth="3.5" strokeLinecap="round" />
      </svg>
      <h2 id="lq-start-title" className="a-title a-title-lg">
        Your team&apos;s lead list is empty
      </h2>
      <p className="lq-start-lead">
        Leads are the people you want to email. Keep them here and everyone on your team can see who is free to write to, so nobody emails the same person twice.
      </p>
      <ol className="lq-start-steps">
        {STEPS.map((s) => (
          <li key={s.n}>
            <span className={`a-badge ${s.c}`} aria-hidden="true">
              {s.n}
            </span>
            <span>
              <b>{s.title}</b>
              <span className="lq-start-text">{s.text}</span>
            </span>
          </li>
        ))}
      </ol>
      <div className="lq-empty-acts">
        <AddLead className="a-btn a-c-green" suggestions={suggestions} label="Add a lead" />
        <ImportLeads className="a-btn-ghost" label="Import a CSV" />
      </div>
      <p className="lq-start-note">
        Have a spreadsheet? Save it as CSV with an Email column. <SampleLink />
      </p>
    </section>
  );
}
