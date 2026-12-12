import Link from "next/link";
import { redirect } from "next/navigation";
import { SignupForm } from "@/components/auth/SignupForm";
import { AuthFrame, AuthHead } from "@/components/AuthFrame";
import { getViewer } from "@/lib/auth";
import { PLANS, TRIAL_DAYS, TRIAL_TIER } from "@/server/plans/plans";

export const dynamic = "force-dynamic";
export const metadata = { title: "Start your organization · OxynCRM" };

const GETS = [
  { title: "One shared lead list", body: "Everyone sees who's being contacted, so no one emails the same person twice." },
  { title: "Follow-ups that come back to you", body: "Log an email you sent from Gmail and get reminded when it's time to write again." },
  { title: "A weekly league", body: "Points for emails and leads, a leaderboard and streaks that keep the team moving." },
];

const NEXT = ["Create your account and name your organization.", "Invite your team from the Team page.", "Log your first email and watch the league start."];

function SignupAside() {
  return (
    <div className="signup-aside">
      <p className="signup-aside-kicker">
        {TRIAL_DAYS} days of {PLANS[TRIAL_TIER].name} free · no card needed
      </p>
      <h2 className="signup-aside-title">Everything your sales team needs to keep emails moving.</h2>
      <ul className="signup-gets">
        {GETS.map((g) => (
          <li key={g.title}>
            <span className="signup-tick" aria-hidden="true">
              <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round">
                <path d="M5 12.5l4.5 4.5L19 7.5" />
              </svg>
            </span>
            <span>
              <b>{g.title}</b>
              <span>{g.body}</span>
            </span>
          </li>
        ))}
      </ul>
      <div className="signup-next">
        <h3>What happens next</h3>
        <ol>
          {NEXT.map((n) => (
            <li key={n}>{n}</li>
          ))}
        </ol>
      </div>
    </div>
  );
}

export default async function SignupPage() {
  const viewer = await getViewer();
  if (viewer) redirect(viewer.orgId ? "/" : "/signup/organization");

  return (
    <AuthFrame
      aside={<SignupAside />}
      foot={
        <>
          Already have an account? <Link href="/login">Sign in</Link>
        </>
      }
    >
      <AuthHead title="Start your organization">
        Make your account, name your team, and you&apos;re in. It takes a minute.
      </AuthHead>
      <SignupForm />
    </AuthFrame>
  );
}
