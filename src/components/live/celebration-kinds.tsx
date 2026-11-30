"use client";

import Link from "next/link";
import { CelebrateToast } from "@/components/celebrate/CelebrateToast";
import { LevelUp } from "@/components/celebrate/LevelUp";
import { MomentGoals } from "@/components/celebrate/MomentGoals";
import { MomentMedal } from "@/components/celebrate/MomentMedal";
import { MomentMovedUp } from "@/components/celebrate/MomentMovedUp";
import { PrizeWon } from "@/components/celebrate/PrizeWon";
import { StreakKept } from "@/components/celebrate/StreakKept";
import { LeagueBadge } from "@/components/league/LeagueBadge";
import { leagueFor, ordinal } from "@/lib/game";
import { Card } from "./CelebrationCard";
import type { CelebrationRegistry, Kind, ViewProps } from "./celebration-types";

function LeagueOverlay({ item, level, calm, onClose, onReplay }: ViewProps<"league">) {
  return <LevelUp level={item.level} full progress={level.progress} calm={calm} play={item.play} onDone={onClose} onReplay={onReplay} />;
}

function PrizeOverlay({ item, calm, onClose, onReplay }: ViewProps<"prize">) {
  return <PrizeWon stamp={item.stamp} calm={calm} play={item.play} onDone={onClose} onReplay={onReplay} />;
}

function MedalOverlay({ item, calm, onClose, onReplay }: ViewProps<"medal">) {
  return (
    <>
      <MomentMedal place={item.place} week="last week" calm={calm} play={item.play} onReplay={onReplay} />
      <button type="button" className="a-btn live-btn" onClick={onClose}>
        Nice
      </button>
    </>
  );
}

function TierToast({ item, level, calm, onClose, onReplay }: ViewProps<"tier">) {
  const L = leagueFor(item.level);
  return (
    <CelebrateToast
      placement="stage"
      calm={calm}
      play={item.play}
      stayMs={8000}
      onDone={onClose}
      onReplay={onReplay}
      badge={<LeagueBadge level={item.level} size={44} decorative />}
      title={`You moved up to ${L.name}`}
      body={`Leagues never go down. ${level.toGo} ${level.toGo === 1 ? "point" : "points"} to ${L.nextName ?? "the top"}.`}
    />
  );
}

function GoalsToast({ item, calm, onClose, onReplay }: ViewProps<"goals">) {
  return (
    <Card stayMs={9000} onClose={onClose}>
      <MomentGoals calm={calm} play={item.play} onReplay={onReplay} />
    </Card>
  );
}

function StreakToast({ item, calm, onClose, onReplay }: ViewProps<"streak">) {
  return (
    <Card stayMs={7000} onClose={onClose}>
      <StreakKept days={item.days} calm={calm} play={item.play} onReplay={onReplay} />
    </Card>
  );
}

function RaceToast({ item, calm, onClose, onReplay }: ViewProps<"race">) {
  return (
    <Card stayMs={8000} onClose={onClose}>
      <div className="live-mini">
        <MomentMovedUp from={item.from} to={item.to} calm={calm} play={item.play} onReplay={onReplay} />
      </div>
      <p className="live-line a-title">You moved up to {ordinal(item.to)} this week</p>
      <Link href="/leaderboard" className="live-link" onClick={onClose}>
        See the leaderboard
      </Link>
    </Card>
  );
}

/**
 * Every celebration in one table. To add one: add its name to `Kind` and its data to `Item` (celebration-types.ts), add an
 * entry here, and push it from `useLiveCelebrations` when it happens. Priority: league, tier, medal, prize, goals, race, streak.
 * Only entries with an `overlay` take over the screen; the rest are small corner cards.
 */
export const CELEBRATION_KINDS: CelebrationRegistry = {
  league: { priority: 0, label: (i) => `You reached ${leagueFor(i.level).leagueName} League`, overlay: LeagueOverlay },
  tier: { priority: 1, label: () => "Celebration", toast: TierToast },
  medal: { priority: 2, label: () => "Your medal from last week", overlay: MedalOverlay },
  prize: { priority: 3, label: (i) => `You won ${i.stamp.name}`, overlay: PrizeOverlay },
  goals: { priority: 4, label: () => "Celebration", toast: GoalsToast },
  race: { priority: 5, label: () => "Celebration", toast: RaceToast },
  streak: { priority: 6, label: () => "Celebration", toast: StreakToast },
};

export const KINDS = Object.keys(CELEBRATION_KINDS) as Kind[];
