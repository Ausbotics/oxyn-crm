"use client";

import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { Announce } from "./parts";

export type TouchChip = { id: string; label: string; count: number };

const DEFAULT: TouchChip[] = [
  { id: "all", label: "All", count: 24 },
  { id: "sent", label: "Sent", count: 20 },
  { id: "draft", label: "Drafts", count: 4 },
];

/**
 * Tab and filter press (about 0.35 seconds): a soft blue highlight slides under the chip you press and its
 * number bumps. Every press plays it, also on the chip that is already chosen (the number bumps again).
 * `calm` makes the highlight jump with no bump. Change `play` to press the next chip for the person.
 */
export function TouchChips({ items = DEFAULT, calm, play }: { items?: TouchChip[]; calm?: boolean; play?: number }) {
  const [active, setActive] = useState(items[0]?.id ?? "");
  const [tick, setTick] = useState(0);
  const [ready, setReady] = useState(false);
  const [box, setBox] = useState({ x: 0, y: 0, w: 0, h: 0 });
  const row = useRef<HTMLDivElement>(null);
  const refs = useRef<Record<string, HTMLButtonElement | null>>({});

  const measure = () => {
    const el = refs.current[active];
    if (el) setBox({ x: el.offsetLeft, y: el.offsetTop, w: el.offsetWidth, h: el.offsetHeight });
  };
  useLayoutEffect(measure, [active, items]); // eslint-disable-line react-hooks/exhaustive-deps
  // The resize listener is added once, so it asks the latest `measure` (the one that knows the chip chosen now).
  const measureRef = useRef(measure);
  measureRef.current = measure;
  useEffect(() => {
    const f = requestAnimationFrame(() => setReady(true));
    const onResize = () => measureRef.current();
    window.addEventListener("resize", onResize);
    return () => {
      cancelAnimationFrame(f);
      window.removeEventListener("resize", onResize);
    };
  }, []);

  const press = (id: string) => {
    setActive(id);
    setTick((t) => t + 1);
  };
  const pressRef = useRef(press);
  pressRef.current = press;
  const seen = useRef(play);
  useEffect(() => {
    if (play === seen.current) return;
    seen.current = play;
    const i = items.findIndex((c) => c.id === active);
    const nextChip = items[(i + 1) % Math.max(1, items.length)];
    if (nextChip) pressRef.current(nextChip.id);
  }, [play]); // eslint-disable-line react-hooks/exhaustive-deps

  const cur = items.find((i) => i.id === active);
  return (
    <div className={`sm-root sm-chips${calm ? " sm-calm" : ""}`}>
      <div className="sm-chip-row" ref={row} role="group" aria-label="Filter emails">
        <span
          className="sm-chip-pill"
          data-ready={ready ? "" : undefined}
          aria-hidden="true"
          style={{ width: box.w, height: box.h, transform: `translate(${box.x}px, ${box.y}px)` }}
        />
        {items.map((c) => (
          <button
            key={c.id}
            type="button"
            ref={(el) => {
              refs.current[c.id] = el;
            }}
            className="a-chip sm-chip"
            aria-pressed={c.id === active}
            onClick={() => press(c.id)}
          >
            {c.label}
            <span key={c.id === active ? tick : 0} className={`a-chip-n sm-n${c.id === active && tick > 0 ? " sm-bump" : ""}`}>
              {c.count}
            </span>
          </button>
        ))}
      </div>
      {tick > 0 && cur && <Announce key={tick} text={`Showing ${cur.label.toLowerCase()}, ${cur.count} emails`} delay={0} />}
    </div>
  );
}
