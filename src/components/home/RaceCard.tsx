"use client";

import Link from "next/link";
import type { ReactNode } from "react";
import { weekRace, type WeekRow } from "@/lib/goals";
import { Trophy } from "./icons";

const PLACE_TROPHY = [
  { fill: "var(--a-gold)", light: "var(--a-gold-light)" },
  { fill: "var(--a-silver)", light: "var(--a-silver-light)" },
  { fill: "var(--a-bronze)", light: "var(--a-bronze-light)" },
];
const pts = (n: number) => `${n} ${n === 1 ? "point" : "points"}`;

export function RaceCard({ rows, meId, now }: { rows: WeekRow[]; meId: string; now: Date | null }) {
  const race = now ? weekRace(rows, meId, now) : null;
  let title: ReactNode = " ";
  let sub = " ";
  let tone = { fill: "var(--a-grey-edge)", light: "var(--a-grey)" };
  if (race) {
    if (!race.me || race.position === null) {
      title = "You're not in the race yet";
      sub = "Log an email to earn your first points this week.";
    } else {
      title = (
        <>
          You&apos;re ranked <span className="h-rank">#{race.position}</span>
        </>
      );
      tone = PLACE_TROPHY[race.position - 1] ?? tone;
      if (race.position === 1) {
        sub = race.rival ? `You lead ${race.rival.name.split(" ")[0]} by ${pts(race.me.total - race.rival.total)}.` : "Nobody else has points this week yet.";
      } else if (race.ahead) {
        sub = `${pts(race.ahead.total - race.me.total)} behind ${race.ahead.name.split(" ")[0]}.`;
      }
    }
  }
  return (
    <section className="a-card a-card-pad h-side-card" aria-labelledby="race-title" data-tour="home-race">
      <div className="a-card-head">
        <h3 id="race-title" className="a-title a-title-md">
          This week&apos;s race
        </h3>
        <Link href="/leaderboard" className="a-cap a-link">
          View board
        </Link>
      </div>
      <div className="h-race">
        <Trophy fill={tone.fill} light={tone.light} />
        <div className="h-race-text">
          <span className="h-race-title">{title}</span>
          <span className="h-race-sub">{sub}</span>
        </div>
      </div>
    </section>
  );
}
