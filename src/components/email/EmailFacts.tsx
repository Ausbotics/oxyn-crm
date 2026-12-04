import type { ReactNode } from "react";
import { When } from "@/components/When";

/** The "Details" card beside an email: when it was sent, to whom, which lead, and by whom. */
export function EmailFacts({
  sentAt,
  recipientEmail,
  forLead,
  leadName,
  sentBy,
  note,
}: {
  sentAt: string | null;
  recipientEmail: string;
  forLead: boolean;
  leadName?: string | null;
  sentBy?: string;
  note?: ReactNode;
}) {
  return (
    <section className="card" aria-label="Details" data-tour="email-details">
      <dl className="facts">
        <div className="fact">
          <dt>Sent</dt>
          <dd>
            <When at={sentAt} fallback="Not yet" />
          </dd>
        </div>
        <div className="fact">
          <dt>To</dt>
          <dd className="fact-long" title={recipientEmail}>
            {recipientEmail}
          </dd>
        </div>
        <div className="fact">
          <dt>Lead</dt>
          <dd className="fact-long" title={leadName ?? undefined}>
            {forLead ? leadName || "From the lead list" : "Not from the lead list"}
          </dd>
        </div>
        {sentBy && (
          <div className="fact">
            <dt>Sent by</dt>
            <dd>{sentBy}</dd>
          </div>
        )}
      </dl>
      {note}
    </section>
  );
}
