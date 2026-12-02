"use client";

import { useEffect, useRef, useState } from "react";
import type { ServerFacts } from "@/components/game/GameData";
import { useMyGame } from "@/components/game/useMyGame";
import { dayKey, sendDays } from "@/lib/game";
import { FollowUpsDue } from "@/components/home/FollowUpsDue";
import type { DueItem } from "@/lib/follow-up-time";
import type { WeekRow } from "@/lib/goals";
import { GoalDaysCard } from "./GoalDaysCard";
import { GoalsCard } from "./GoalsCard";
import { RaceCard } from "./RaceCard";
import { StreakCard } from "./StreakCard";
import { CheckDot, Bolt, Flame } from "./icons";
import { useNow } from "./useNow";

type Props = {
  meId: string;
  facts: ServerFacts;
  times: string[];
  total: number;
  /** Your sent emails that were for a lead from the lead list. */
  leadEmails: number;
  rows: WeekRow[];
  leadTimes: string[];
  /** Reminders due now (the longest overdue first). */
  followUps: DueItem[];
  /** When you wrote follow-ups for reminders that were due. */
  followUpTimes: string[];
};

/** The right-hand column of Home: your numbers, this week's race, today's goals and your week of streak days. */
export function SideColumn({ meId, facts, times, total, leadEmails, rows, leadTimes, followUps, followUpTimes }: Props) {
  const game = useMyGame(facts, times);
  const now = useNow();
  const streak = game?.streak ?? 0;
  // True when you have sends from before the 90 days of `times`, so earlier days and weeks aren't "before you started".
  const olderSends = facts.sent > times.length;
  // Streak at risk: after 5 pm, nothing sent today, and a streak to lose. Decided once per visit, so it never loops.
  const sentToday = !!now && sendDays(times).has(dayKey(now));
  const [atRisk, setAtRisk] = useState(false);
  const decided = useRef(false);
  useEffect(() => {
    if (decided.current || !now || !game) return;
    decided.current = true;
    if (now.getHours() >= 17 && !sentToday && streak > 0) setAtRisk(true);
  }, [now, game, sentToday, streak]);
  const risk = atRisk && !sentToday;
  return (
    <>
      <FollowUpsDue items={followUps} />
      <div className="h-strip">
        <span className="h-strip-item" style={{ color: "var(--a-orange-ink)" }} title="Day streak">
          <span className={risk ? "tt-breath" : undefined}>
            <Flame size={20} color="var(--a-orange)" inner={null} />
          </span>
          {game ? streak : " "}
        </span>
        <span className="h-strip-item" style={{ color: "var(--a-yellow-ink)" }} title="Points in all">
          <Bolt />
          {total}
        </span>
        <span className="h-strip-item" style={{ color: "var(--a-blue-ink)" }} title="Emails to leads from the lead list">
          <CheckDot />
          {leadEmails} to {leadEmails === 1 ? "a lead" : "leads"}
        </span>
      </div>
      <RaceCard rows={rows} meId={meId} now={now} />
      <GoalsCard times={times} leadTimes={leadTimes} followUpTimes={followUpTimes} due={followUps.length} now={now} />
      <StreakCard times={times} streak={streak} ready={!!game} now={now} risk={risk} />
      <GoalDaysCard times={times} olderSends={olderSends} now={now} />
    </>
  );
}
