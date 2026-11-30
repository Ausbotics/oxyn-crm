import Link from "next/link";
import { DitherSun } from "./DitherSun";

/** The close: one last line, and the one action. Behind it, the hero's dotted ball rises over the footer. */
export function Closing() {
  return (
    <section className="ld-section ld-close" aria-labelledby="close-title">
      <DitherSun />
      <div className="ld-wrap ld-close-in">
        <h2 id="close-title" className="ld-display">
          Tomorrow morning, your team knows who to email.
        </h2>
        <div className="ld-close-side">
          <p className="ld-lead">Set up your organization, invite the team, and keep sending from the Gmail you already use.</p>
          <div className="ld-actions">
            <Link href="/signup" className="a-btn ld-btn">
              Start your organization
            </Link>
            <Link href="/login" className="ld-textlink">
              Sign in
            </Link>
          </div>
        </div>
      </div>
    </section>
  );
}
