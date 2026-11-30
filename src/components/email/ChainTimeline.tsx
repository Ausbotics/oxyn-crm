import Link from "next/link";
import { When } from "@/components/When";
import { StatusTag } from "@/components/ui";
import type { EmailStatus as Status } from "@/server/repositories/contracts/email";
import { ordinal } from "@/lib/follow-up-time";
import { iso } from "@/lib/format";

export type ChainStep = {
  id: string;
  step: number;
  label: string | null;
  status: Status;
  sentAt: Date | null;
};

/** The emails of one chain as a numbered timeline: 1st, 2nd, 3rd, each with its status and when it was sent. */
export function ChainTimeline({ steps, currentId }: { steps: ChainStep[]; currentId: string }) {
  return (
    <section className="card" aria-labelledby="chain-heading" data-tour="email-chain">
      <div className="card-head">
        <h2 id="chain-heading">Follow-up chain</h2>
        <span className="aside">{steps.length} emails to this person</span>
      </div>
      <ol className="fu-chain">
        {steps.map((s) => {
          const here = s.id === currentId;
          return (
            <li key={s.id} className={`fu-step-li${here ? " fu-here" : ""}`}>
              <span className="fu-num" aria-hidden="true">{s.step}</span>
              <Link href={`/emails/${s.id}`} className="fu-step-link" aria-current={here ? "page" : undefined}>
                <span className="fu-step-main">
                  <span className="fu-step-title">
                    {ordinal(s.step)} email{here ? " (this one)" : ""}
                  </span>
                  <span className="fu-step-sub">{s.label || "No subject added"}</span>
                </span>
                <span className="fu-step-meta">
                  <StatusTag status={s.status} />
                  <span className="fu-step-when">{s.sentAt ? <When at={iso(s.sentAt)} /> : "Not sent yet"}</span>
                </span>
              </Link>
            </li>
          );
        })}
      </ol>
    </section>
  );
}
