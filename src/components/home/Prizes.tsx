"use client";

import type { ServerFacts } from "@/components/game/GameData";
import { useMyGame } from "@/components/game/useMyGame";
import { STAMPS, earned } from "@/lib/game";
import { Lock, Star } from "./icons";

/** Colours for won prizes, in turn, so a row of them reads as a varied set. */
const COLOURS = ["blue", "orange", "pink", "green", "purple", "teal", "red", "yellow"] as const;

/** "Prizes": one square for each stamp. Won ones are coloured with a white star, ones still to win are grey with a lock. */
export function Prizes({ facts, times }: { facts: ServerFacts; times: string[] }) {
  const game = useMyGame(facts, times);
  const items = STAMPS.map((stamp, i) => ({ stamp, colour: COLOURS[i % COLOURS.length], won: game ? earned(stamp, game.facts) : false, progress: game ? stamp.progress(game.facts) : null }));
  const won = items.filter((x) => x.won).length;
  // Won prizes come first, in the list's order.
  const ordered = [...items.filter((x) => x.won), ...items.filter((x) => !x.won)];
  return (
    <section className="a-section" aria-labelledby="prizes-title" data-tour="home-prizes">
      <div className="a-section-head">
        <h2 id="prizes-title" className="a-title a-title-lg">
          Prizes
        </h2>
        <span className="a-cap a-muted-text">{game ? `${won} of ${STAMPS.length} won` : " "}</span>
      </div>
      <ul className="a-card h-prizes">
        {ordered.map(({ stamp, colour, won: isWon, progress }) => (
          <li key={stamp.id} className="h-prize" title={isWon ? stamp.how : `${stamp.how}${progress ? ` (${progress.have} of ${progress.need})` : ""}`}>
            <span className={`h-prize-tile ${isWon ? `a-c-${colour}` : "a-c-grey h-locked"}`}>{isWon ? <Star /> : <Lock />}</span>
            <span className={`h-prize-name${isWon ? "" : " h-prize-name-off"}`}>{stamp.name}</span>
            <span className="sr-only">{isWon ? "Won" : "Not won yet"}</span>
          </li>
        ))}
      </ul>
    </section>
  );
}
