import type { ReactNode } from "react";

/**
 * The two things to do before an email counts: write and send it in Gmail, then mark it sent here.
 * OxynCRM never sends anything itself, so the first step is simply read and the second is the button.
 */
export function SendSteps({
  firstName,
  worth,
  sendForm,
}: {
  firstName: string;
  /** What pressing "I've sent it" earns, in one plain line. */
  worth?: string;
  /** The "I've sent it" form (a server action), rendered in step 2. */
  sendForm: ReactNode;
}) {
  return (
    <section className="card steps tt-enter" aria-label="How to send this email" data-tour="email-steps">
      <ol className="step-list">
        <li className="step" data-tour="email-step-copy">
          <span className="step-n" aria-hidden="true">1</span>
          <div className="step-body">
            <h3>Write and send it in Gmail</h3>
            <p>Send your email to {firstName} from Gmail, the same way you always do. OxynCRM never sends email for you.</p>
          </div>
        </li>

        <li className="step current" aria-current="step" data-tour="email-step-sent">
          <span className="step-n" aria-hidden="true">2</span>
          <div className="step-body">
            <h3>Mark it sent here</h3>
            <p>Once it&apos;s gone, come back and press this. That&apos;s when it earns points and your follow-up reminder starts.</p>
            {sendForm}
            {worth && <p className="step-worth">{worth}</p>}
          </div>
        </li>
      </ol>
    </section>
  );
}
