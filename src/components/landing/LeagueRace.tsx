"use client";

import { AnimatePresence, motion, useInView } from "motion/react";
import { useEffect, useRef, useState } from "react";
import { Avatar, type Hue } from "./MockParts";
import { useCalm } from "./useCalm";

const EASE = [0.16, 1, 0.3, 1] as const;

type Racer = { id: string; name: string; hue: Hue; pts: number; me?: boolean };

/** 0: before you send. 1: two emails sent, +2. 2: you pass Sam. Ends on the same scores as the league in ProductMock. */
function board(step: number): Racer[] {
  const rows: Racer[] = [
    { id: "maya", name: "Maya Chen", hue: "orange", pts: 58 },
    { id: "sam", name: "Sam Ortiz", hue: "green", pts: 43 },
    { id: "you", name: "You", hue: "blue", pts: step >= 1 ? 44 : 42, me: true },
    { id: "leo", name: "Leo Park", hue: "red", pts: 27 },
  ];
  if (step >= 2) [rows[1], rows[2]] = [rows[2], rows[1]];
  return rows;
}

/**
 * This week's race, playing one small moment the first time you scroll to it: you send two emails, two
 * points land, and you move up a place. It then stays as it ended. With reduced motion (and before the page
 * has loaded) it simply shows a finished board.
 */
export function LeagueRace() {
  const ref = useRef<HTMLDivElement>(null);
  const inView = useInView(ref, { once: true, amount: 0.6 });
  const calm = useCalm();
  const [step, setStep] = useState(2);
  const [armed, setArmed] = useState(false);

  // Only rewind to the start when the board is still below the fold, so nothing jumps in front of the reader.
  useEffect(() => {
    const el = ref.current;
    if (!el || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    if (el.getBoundingClientRect().top > window.innerHeight * 0.9) {
      setArmed(true);
      setStep(0);
    }
  }, []);

  useEffect(() => {
    if (!armed || !inView) return;
    const a = window.setTimeout(() => setStep(1), 500);
    const b = window.setTimeout(() => setStep(2), 1500);
    return () => {
      window.clearTimeout(a);
      window.clearTimeout(b);
    };
  }, [armed, inView]);

  const rows = board(step);
  const moving = armed && !calm;

  return (
    <div ref={ref} className="ld-appcard">
      <div className="ld-appcard-head">
        <h3>This week&apos;s race</h3>
        <span>Top 3 get a medal</span>
      </div>
      <p className="sr-only">An example leaderboard: Maya Chen 58 points, you 44, Sam Ortiz 43, Leo Park 27. Two emails you sent have just moved you up to second place.</p>
      <ol className="ld-race-list" aria-hidden="true">
        {rows.map((r, i) => (
          <motion.li key={r.id} layout={moving} transition={{ duration: 0.6, ease: EASE }} className={`ld-racer${r.me ? " ld-racer-me" : ""}`}>
            <span className={`ld-place ld-place-${i + 1}`}>{i + 1}</span>
            <Avatar name={r.name} hue={r.hue} size={40} solid />
            <span className="ld-racer-name">
              {r.name}
              {r.me && step >= 2 && <span className="ld-up">Up 1 place</span>}
            </span>
            <span className="ld-racer-pts">
              <AnimatePresence>
                {r.me && step === 1 && moving && (
                  <motion.span
                    key="plus"
                    className="ld-plus ld-plus-float"
                    initial={{ opacity: 0, y: 4, scale: 0.85 }}
                    animate={{ opacity: 1, y: -2, scale: 1 }}
                    exit={{ opacity: 0, y: -10 }}
                    transition={{ duration: 0.35, ease: EASE }}
                  >
                    +2
                  </motion.span>
                )}
              </AnimatePresence>
              <b>{r.pts}</b> pts
            </span>
          </motion.li>
        ))}
      </ol>
      <p className="ld-race-foot">
        <span className="ld-race-dot" aria-hidden="true" />
        You sent 2 emails this morning. +2
      </p>
    </div>
  );
}
