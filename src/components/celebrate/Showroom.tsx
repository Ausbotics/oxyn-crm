"use client";

import { useState, type ReactNode } from "react";
import { STAMPS } from "@/lib/game";
import { CelebrateToast } from "./CelebrateToast";
import { Demo } from "./Demo";
import { LevelMark } from "./LevelMark";
import { LevelUp } from "./LevelUp";
import { GoalsCard, LeadCard, MedalCard, MovedUpCard } from "./MoreMoments";
import { MoreSmall } from "./MoreSmall";
import { PointsPop } from "./PointsPop";
import { PrizeWon } from "./PrizeWon";
import { StreakKept } from "./StreakKept";

const STAMP = STAMPS.find((s) => s.id === "sent-10") ?? STAMPS[0];

function Group({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="cel-group" aria-label={title}>
      <h2 className="a-title a-title-lg cel-group-title">{title}</h2>
      <div className="cel-grid">{children}</div>
    </section>
  );
}

export function Showroom() {
  const [calm, setCalm] = useState(false);
  return (
    <div className={`cel-page${calm ? " cel-calm" : ""}`}>
      <header className="cel-head">
        <h1 className="a-title a-title-xl">Celebrations</h1>
        <p className="cel-lead">Tap any of them to play it again. They also play in the app every time it happens.</p>
      </header>

      <div className="a-card a-card-pad cel-calm-card">
        <div>
          <h2 id="cel-calm-title" className="a-title a-title-md">
            Calm mode
          </h2>
          <p className="cel-desc">If your device is set to reduce motion, every celebration becomes a simple fade. Turn this on to preview that version.</p>
        </div>
        <button type="button" role="switch" aria-checked={calm} aria-labelledby="cel-calm-title" className="cel-switch" onClick={() => setCalm((c) => !c)}>
          <span className="cel-switch-label">{calm ? "On" : "Off"}</span>
          <span className="cel-switch-track" aria-hidden="true">
            <span className="cel-switch-knob" />
          </span>
        </button>
      </div>

      <Group title="Big moments">
        <Demo title="Level up" text="The big moment. The shield drops in, a ring of rays bursts out, the level counts up and the bar spills into the next level." timing="about 1.6 s">
          {({ done, ended, play, replay }) => (ended ? <p className="cel-after">Back to what you were doing.</p> : <LevelUp level={5} progress={0.12} calm={calm} onDone={done} play={play} onReplay={replay} />)}
        </Demo>
        <MovedUpCard calm={calm} />
        <GoalsCard calm={calm} />
        <Demo title="Streak kept" text="Today's circle fills in with a little bounce and the flame wiggles once, then flickers softly." timing="about 1.1 s">
          {({ play, replay }) => <StreakKept days={7} calm={calm} play={play} onReplay={replay} />}
        </Demo>
        <LeadCard calm={calm} />
      </Group>

      <Group title="Rewards">
        <Demo title="New prize" text="The stamp drops in, flips over once, and rays burst out in its own colour." timing="about 1.4 s">
          {({ done, ended, play, replay }) => (ended ? <p className="cel-after">Back to what you were doing.</p> : <PrizeWon stamp={STAMP} calm={calm} onDone={done} play={play} onReplay={replay} />)}
        </Demo>
        <MedalCard calm={calm} />
        <Demo title="Points earned" text="A small chip floats up from the email you just sent, and your total counts up." timing="about 1.2 s">
          {({ play, replay }) => <PointsPop from={65} to={69} calm={calm} play={play} onReplay={replay} />}
        </Demo>
        <Demo title="Small card" text="A quiet card that slides in at the bottom right, for when a full screen would be too much." timing="about 0.6 s, then it stays a few seconds">
          {({ done, ended, play, replay }) =>
            ended ? (
              <p className="cel-after">The card closed by itself.</p>
            ) : (
              <CelebrateToast placement="stage" calm={calm} stayMs={8000} onDone={done} play={play} onReplay={replay} badge={<LevelMark level={5} size={40} />} title="You reached Level 5" body="Levels never go down. The next one starts at 500 points." />
            )
          }
        </Demo>
      </Group>

      <Group title="Small touches">
        <MoreSmall calm={calm} />
      </Group>
    </div>
  );
}
