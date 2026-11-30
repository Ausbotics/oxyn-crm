import Link from "next/link";
import { LeagueBadge } from "@/components/league/LeagueBadge";
import { TrackButton } from "@/components/TrackEmail";
import { POINTS_LEAD, POINTS_SENT } from "@/lib/game";

/**
 * The leaderboard for an organization where nobody has logged an email yet: one friendly card
 * instead of an empty ranking, empty leaders and an empty chart. `alone` when the viewer is the only one
 * on the team; `canInvite` when they may add teammates (owners and admins).
 */
export function FirstRace({ alone, canInvite }: { alone: boolean; canInvite: boolean }) {
  return (
    <section className="a-card a-card-pad lb-first" aria-labelledby="first-race-title" data-tour="lb-first">
      <LeagueBadge level={1} size={64} decorative />
      <h2 id="first-race-title" className="a-title a-title-lg">
        Your race starts here
      </h2>
      <p>
        {alone
          ? "Log your first email to earn your first points and take the top spot."
          : "Nobody has logged an email yet. The first one logged puts its sender at the top."}
      </p>
      <ol className="lb-first-steps" aria-label="How points are earned">
        <li>
          <b className="a-num">+{POINTS_SENT}</b> You log the email
        </li>
        <li>
          <b className="a-num">+{POINTS_LEAD}</b> It&apos;s to a lead from the list
        </li>
      </ol>
      <div className="lb-first-actions">
        <TrackButton className="a-btn">Log your first email</TrackButton>
        {alone && canInvite && (
          <Link href="/team" className="a-btn a-btn-ghost">
            Invite your team
          </Link>
        )}
      </div>
      {alone && !canInvite && <p className="lb-note">It&apos;s just you so far. The board fills up as teammates join.</p>}
    </section>
  );
}
