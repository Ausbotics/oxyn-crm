"use client";

import Link from "next/link";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { Announce } from "@/components/celebrate/parts";

/** `count` is optional: leave it out when the totals are shown elsewhere on the page. */
export type ChipTab = { key: string; label: string; count?: number; href: string };

/**
 * Filter tabs that are real links (they work without scripts). On press, one soft highlight slides to the pressed
 * chip straight away, before the new page arrives, and its number gives a small bump. Every press plays it,
 * also on the chip that is already chosen.
 */
export function ChipTabs({ tabs, current, label, className = "", tour }: { tabs: ChipTab[]; current: string; label: string; className?: string; tour?: string }) {
  const [active, setActive] = useState(current);
  const [tick, setTick] = useState(0);
  const [ready, setReady] = useState(false);
  const [animate, setAnimate] = useState(false);
  const [box, setBox] = useState({ x: 0, y: 0, w: 0, h: 0 });
  const refs = useRef<Record<string, HTMLAnchorElement | null>>({});

  useEffect(() => setActive(current), [current]);

  const measure = () => {
    const el = refs.current[active];
    if (!el) return;
    const next = { x: el.offsetLeft, y: el.offsetTop, w: el.offsetWidth, h: el.offsetHeight };
    setBox((b) => (b.x === next.x && b.y === next.y && b.w === next.w && b.h === next.h ? b : next));
  };
  const sig = tabs.map((t) => `${t.key}${t.count}`).join();
  useLayoutEffect(() => {
    measure();
    setReady(true);
  }, [active, sig]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    const f = requestAnimationFrame(() => setAnimate(true));
    window.addEventListener("resize", measure);
    return () => {
      cancelAnimationFrame(f);
      window.removeEventListener("resize", measure);
    };
  }, [active]); // eslint-disable-line react-hooks/exhaustive-deps

  const now = tabs.find((t) => t.key === active);
  return (
    <nav className={`tt-tabs ${className}`} aria-label={label} data-tour={tour} data-ready={ready ? "" : undefined} data-animate={animate ? "" : undefined}>
      <span className="tt-pill" aria-hidden="true" style={{ width: box.w, height: box.h, transform: `translate(${box.x}px, ${box.y}px)` }} />
      {tabs.map((t) => (
        <Link
          key={t.key}
          href={t.href}
          ref={(el) => {
            refs.current[t.key] = el;
          }}
          className="a-chip tt-chip"
          aria-current={t.key === active ? "true" : undefined}
          onClick={(e) => {
            if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
            setActive(t.key);
            setTick((n) => n + 1);
          }}
        >
          {t.label}
          {t.count !== undefined && (
            <span key={t.key === active ? tick : 0} className={`a-chip-n tt-n${t.key === active && tick > 0 ? " sm-bump" : ""}`}>
              {t.count}
            </span>
          )}
        </Link>
      ))}
      {tick > 0 && now && <Announce key={tick} text={now.count === undefined ? `Showing ${now.label.toLowerCase()}` : `Showing ${now.label.toLowerCase()}, ${now.count}`} delay={0} />}
    </nav>
  );
}
