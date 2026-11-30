"use client";

import { LEAD_HOLD_DAYS } from "@/lib/leads";
import { Demo } from "./Demo";
import { MomentGoals } from "./MomentGoals";
import { MomentLeadClaimed } from "./MomentLeadClaimed";
import { MomentMedal } from "./MomentMedal";
import { MomentMovedUp } from "./MomentMovedUp";

export function MovedUpCard({ calm }: { calm: boolean }) {
  return (
    <Demo title="Moved up the leaderboard" text="Your row slides up past the person above, the place number rolls from 3 to 2, and a small chip says you gained a place." timing="about 1.4 s">
      {({ play, replay }) => <MomentMovedUp from={3} to={2} calm={calm} play={play} onReplay={replay} />}
    </Demo>
  );
}

export function MedalCard({ calm }: { calm: boolean }) {
  return (
    <Demo title="Medal won" text="When a week ends in the top three, a medal swings in on its ribbon, settles, and catches the light once." timing="about 1.6 s">
      {({ play, replay }) => <MomentMedal place={2} calm={calm} play={play} onReplay={replay} />}
    </Demo>
  );
}

export function GoalsCard({ calm }: { calm: boolean }) {
  return (
    <Demo title="Daily goals complete" text="Today's three goals fill one after another, then a small chest pops open and a few coins hop out." timing="about 1.8 s">
      {({ play, replay }) => <MomentGoals calm={calm} play={play} onReplay={replay} />}
    </Demo>
  );
}

export function LeadCard({ calm }: { calm: boolean }) {
  return (
    <Demo title="Lead claimed" text="A small stamp thumps onto the lead and its lock closes, so everyone can see it is yours for a while." timing="about 1.1 s">
      {({ play, replay }) => <MomentLeadClaimed days={LEAD_HOLD_DAYS} calm={calm} play={play} onReplay={replay} />}
    </Demo>
  );
}

/** Bigger moments: leaderboard climb, medal, daily goals, lead claimed. */
export function MoreMoments({ calm }: { calm: boolean }) {
  return (
    <>
      <MovedUpCard calm={calm} />
      <MedalCard calm={calm} />
      <GoalsCard calm={calm} />
      <LeadCard calm={calm} />
    </>
  );
}
