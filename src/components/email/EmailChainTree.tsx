import Link from "next/link";
import { When } from "@/components/When";
import { StatusTag } from "@/components/ui";
import type { EmailStatus, EmailType } from "@/server/repositories/contracts/email";
import { EMAIL_TYPE_HELP, EMAIL_TYPE_LABEL, subjectLine } from "@/lib/email-type";
import { ordinal } from "@/lib/follow-up-time";
import { iso } from "@/lib/format";

export type ChainEmail = {
  id: string;
  step: number;
  type: EmailType;
  label: string | null;
  subject: string;
  status: EmailStatus;
  sentAt: Date | null;
};

/** How far each type sits in from the left: follow-ups under the initiate, the close under the follow-ups. */
const LEVEL: Record<EmailType, number> = { initiate: 0, "follow-up": 1, close: 2 };

/**
 * An email chain as an accordion. Closed, one card shows the chain as pills, in order. Open, it lists every
 * email, indented by type, each linking to its page. Plain <details>, so it opens without any script.
 */
export function EmailChainTree({
  emails,
  currentId,
  open = false,
  title = "Email thread",
}: {
  emails: ChainEmail[];
  currentId?: string;
  open?: boolean;
  title?: string;
}) {
  const sent = emails.filter((e) => e.sentAt).length;
  return (
    <details className="card ec" open={open} data-tour="email-chain">
      <summary className="ec-sum">
        <span className="ec-sum-top">
          <span className="ec-title">{title}</span>
          <span className="ec-count">
            {emails.length} {emails.length === 1 ? "email" : "emails"} · {sent} sent
          </span>
          <svg className="ec-chev" viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="M6 9l6 6 6-6" />
          </svg>
        </span>
        <span className="ec-pills" role="list" aria-label="The thread in order">
          {emails.map((e) => (
            <span
              role="listitem"
              key={e.id}
              className={`ec-pill em-type-${e.type}${e.id === currentId ? " ec-pill-here" : ""}${e.sentAt ? "" : " ec-pill-draft"}`}
              title={`${ordinal(e.step)} email: ${EMAIL_TYPE_LABEL[e.type]}${e.sentAt ? "" : ", not sent yet"}${e.id === currentId ? " (this one)" : ""}`}
            >
              <span className="ec-pill-n" aria-hidden="true">{e.step}</span>
              {EMAIL_TYPE_LABEL[e.type]}
              {!e.sentAt && <span className="sr-only">, not sent yet</span>}
              {e.id === currentId && <span className="sr-only"> (this one)</span>}
            </span>
          ))}
        </span>
      </summary>

      <ol className="ec-tree">
        {emails.map((e) => {
          const here = e.id === currentId;
          return (
            <li key={e.id} className={`ec-node ec-lvl-${LEVEL[e.type]}${here ? " ec-here" : ""}`}>
              <Link href={`/emails/${e.id}`} className="ec-link" aria-current={here ? "page" : undefined}>
                <span className="ec-main">
                  <span className="ec-head">
                    <span className={`fu-step-pill em-type em-type-${e.type}`} style={{ marginLeft: 0 }} title={EMAIL_TYPE_HELP[e.type]}>
                      {EMAIL_TYPE_LABEL[e.type]}
                    </span>
                    <span className="ec-step">
                      {ordinal(e.step)} email{here ? " (this one)" : ""}
                    </span>
                  </span>
                  <span className="ec-sub">{subjectLine(e) || "No subject added"}</span>
                </span>
                <span className="ec-meta">
                  <StatusTag status={e.status} />
                  <span className="ec-when">{e.sentAt ? <When at={iso(e.sentAt)} /> : "Not sent yet"}</span>
                </span>
              </Link>
            </li>
          );
        })}
      </ol>
    </details>
  );
}
