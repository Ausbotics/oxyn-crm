import Link from "next/link";
import { Ink } from "./Ink";

export function Closing() {
  return (
    <section className="ld-section ld-close" aria-labelledby="close-title">
      <div className="ld-wrap ld-close-in">
        <h2 id="close-title" className="ld-display">
          Tomorrow morning, your team knows who to email.
        </h2>
        <div className="ld-close-side">
          <Ink name="pipeline" className="ld-ink-close" />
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
