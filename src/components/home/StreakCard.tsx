"use client";

import { Announce } from "@/components/celebrate/parts";
import { TrackButton } from "@/components/TrackEmail";
import { dayKey, sendDays } from "@/lib/game";
import { Tick } from "./icons";

const LETTERS = ["M", "T", "W", "T", "F", "S", "S"];
const DAY_NAMES = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"];

export function StreakCard({ times, streak, ready, now, risk }: { times: string[]; streak: number; ready: boolean; now: Date | null; risk: boolean }) {
  const days = now ? sendDays(times) : null;
  const monday = now ? new Date(now.getFullYear(), now.getMonth(), now.getDate() - ((now.getDay() + 6) % 7)) : null;
  const todayKey = now ? dayKey(now) : "";
  const sentToday = !!days?.has(todayKey);
  return (
    <section className="a-card a-card-pad h-side-card" aria-labelledby="streak-title" data-tour="home-streak">
      <h3 id="streak-title" className="a-title a-title-md">
        {!ready ? " " : streak > 0 ? `${streak}-day streak` : "No streak yet"}
      </h3>
      <div className="a-days">
        {LETTERS.map((l, i) => {
          const d = monday ? new Date(monday.getFullYear(), monday.getMonth(), monday.getDate() + i) : null;
          const on = !!d && !!days?.has(dayKey(d));
          return (
            <div key={i} className={`a-day${on ? " a-on" : ""}`}>
              {l}
              <span>
                {on && <Tick />}
                {days && <span className="sr-only">{`${DAY_NAMES[i]}: ${on ? "sent" : "not sent"}`}</span>}
              </span>
            </div>
          );
        })}
      </div>
      {risk ? (
        <>
          <p className="sm-nudge tt-nudge">Send one email today to keep your {streak}-day streak</p>
          <Announce text={`Send one email today to keep your ${streak}-day streak`} delay={300} />
          <TrackButton className="a-btn a-btn-sm sm-track tt-track">Log an email</TrackButton>
        </>
      ) : (
      <p className="h-streak-note">
        {!ready ? " " : sentToday ? "You have sent an email today. The streak is safe." : streak > 0 ? "Send one email today to keep it going." : "Send an email on a working day to start a streak."}
      </p>
      )}
    </section>
  );
}
