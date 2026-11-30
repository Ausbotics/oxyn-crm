"use client";

import { useEffect, useRef, useState, type ComponentType, type CSSProperties, type ReactNode } from "react";

/** True when the device asks for less motion, or when the showroom's calm switch is on. */
export function wantsCalm(calm?: boolean): boolean {
  if (calm) return true;
  return typeof window !== "undefined" && typeof window.matchMedia === "function" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

/**
 * A number that counts from `from` to `to` (eases out), starting after `delay` ms. `landed` turns true when it
 * arrives, so the final digit can give one small tick. Calm mode jumps straight to `to` with no tick.
 */
export function useCount(from: number, to: number, delay: number, duration: number, calm?: boolean): { value: number; landed: boolean } {
  const [state, setState] = useState({ value: from, landed: false });
  useEffect(() => {
    if (wantsCalm(calm)) {
      setState({ value: to, landed: false });
      return;
    }
    setState({ value: from, landed: false });
    let raf = 0;
    let start = 0;
    const step = (t: number) => {
      if (!start) start = t;
      const p = Math.min(1, (t - start) / duration);
      const value = Math.round(from + (to - from) * (1 - Math.pow(1 - p, 4)));
      setState({ value, landed: p >= 1 && from !== to });
      if (p < 1) raf = requestAnimationFrame(step);
    };
    const timer = window.setTimeout(() => {
      raf = requestAnimationFrame(step);
    }, delay);
    return () => {
      window.clearTimeout(timer);
      cancelAnimationFrame(raf);
    };
  }, [from, to, delay, duration, calm]);
  return state;
}

/** The plain number version of useCount. */
export function useCountUp(from: number, to: number, delay: number, duration: number, calm?: boolean): number {
  return useCount(from, to, delay, duration, calm).value;
}

/** A counting number whose last step gives one small 1.08 scale tick. */
export function Count({ from, to, delay, duration, calm, suffix }: { from: number; to: number; delay: number; duration: number; calm?: boolean; suffix?: string }) {
  const { value, landed } = useCount(from, to, delay, duration, calm);
  return (
    <span className={`cel-count${landed ? " cel-landed" : ""}`}>
      {value}
      {suffix}
    </span>
  );
}

/** Runs `fn` once after `ms`. */
export function useAfter(ms: number, fn?: () => void) {
  const ref = useRef(fn);
  ref.current = fn;
  useEffect(() => {
    if (!fn) return;
    const t = window.setTimeout(() => ref.current?.(), ms);
    return () => window.clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ms, !!fn]);
}

/** A hidden line that screen readers announce once, a moment after the celebration starts. */
export function Announce({ text, delay = 120 }: { text: string; delay?: number }) {
  const [said, setSaid] = useState("");
  useEffect(() => {
    const t = window.setTimeout(() => setSaid(text), delay);
    return () => window.clearTimeout(t);
  }, [text, delay]);
  return (
    <span className="cel-sr" role="status" aria-live="polite">
      {said}
    </span>
  );
}

/**
 * Restarts every CSS animation running inside `el`, cleanly, from the beginning. Safe to call as fast as the
 * person can press: each call just starts over.
 */
export function restartAnimations(el: HTMLElement | null) {
  if (!el || typeof el.getAnimations !== "function") return;
  const targets = new Set<HTMLElement>();
  for (const a of el.getAnimations({ subtree: true })) {
    if (typeof CSSAnimation !== "undefined" && !(a instanceof CSSAnimation)) continue;
    const t = (a.effect as KeyframeEffect | null)?.target;
    if (t instanceof HTMLElement || (t && "style" in t)) targets.add(t as HTMLElement);
  }
  targets.forEach((t) => {
    t.style.animationName = "none";
  });
  void el.offsetWidth;
  targets.forEach((t) => {
    t.style.animationName = "";
  });
}

/**
 * Wraps a celebration so a changing `play` number starts it over from the top (the animation, the counting
 * numbers and the `onDone` timer). The app can bump the number each time the event happens.
 */
export function withReplay<P extends { play?: number }>(Inner: ComponentType<P>, name: string): ComponentType<P> {
  const Wrapped = (props: P) => <Inner key={props.play ?? 0} {...props} />;
  Wrapped.displayName = name;
  return Wrapped;
}

/**
 * The main object of a celebration. When `onReplay` is given, a real transparent button covers it
 * ("Play again"), and the object lifts 2px with a thin deeper edge on hover. Without it, it is just a wrapper.
 */
export function Obj({ onReplay, className = "", style, children }: { onReplay?: () => void; className?: string; style?: CSSProperties; children: ReactNode }) {
  return (
    <span className={`cel-objwrap${onReplay ? " cel-objwrap-on" : ""}${className ? ` ${className}` : ""}`} style={style}>
      {children}
      {onReplay && <button type="button" className="cel-obj" aria-label="Play again" onClick={onReplay} />}
    </span>
  );
}

/** A soft flat ellipse under something that drops, bounces or swings. Its own keyframes come from `className`. */
export function Shadow({ className = "" }: { className?: string }) {
  return <span className={`cel-shadow ${className}`} aria-hidden="true" />;
}

export type AvatarHue = "blue" | "green" | "orange" | "pink" | "purple" | "teal";

/** A round coloured initial, like the app's people avatars. */
export function Avatar({ name, hue, className = "" }: { name: string; hue: AvatarHue; className?: string }) {
  return (
    <span className={`a-avatar cel-av ${className}`} style={{ ["--a-fill" as string]: `var(--a-${hue})` }} aria-hidden="true">
      {name.trim().charAt(0).toUpperCase()}
    </span>
  );
}

/** Ten rays: each a little different (length, thickness, delay), the same every time. */
const RAYS = [
  { a: 0, len: 19, w: 6, d: 0 },
  { a: 36, len: 12, w: 5, d: 46 },
  { a: 72, len: 21, w: 7, d: 14 },
  { a: 108, len: 13, w: 5, d: 58 },
  { a: 144, len: 17, w: 6, d: 26 },
  { a: 180, len: 11, w: 5, d: 40 },
  { a: 216, len: 20, w: 7, d: 8 },
  { a: 252, len: 14, w: 5, d: 52 },
  { a: 288, len: 16, w: 6, d: 20 },
  { a: 324, len: 12, w: 5, d: 34 },
];

/** Four tiny four-point stars around the object, in a fixed spread. */
const SPARKS = [
  { x: -74, y: -50, s: 8, d: 0 },
  { x: 70, y: -58, s: 6, d: 90 },
  { x: 80, y: 38, s: 7, d: 170 },
  { x: -66, y: 54, s: 6, d: 250 },
];

/**
 * A ring of short rounded rays that burst out once and fade, then a few tiny flat sparkles that twinkle once.
 * Colour comes from `color`.
 */
export function Rays({ color, delay = 80 }: { color: string; delay?: number }) {
  return (
    <span className="cel-burst" aria-hidden="true" style={{ ["--ray" as string]: color }}>
      {RAYS.map((r) => (
        <span key={r.a} className="cel-ray" style={{ ["--r" as string]: `${r.a}deg`, ["--len" as string]: `${r.len}px`, ["--w" as string]: `${r.w}px`, animationDelay: `${delay + r.d}ms` }} />
      ))}
      {SPARKS.map((s, i) => (
        <svg key={i} className="cel-spark" viewBox="0 0 8 8" width={s.s} height={s.s} focusable="false" style={{ left: s.x, top: s.y, marginLeft: -s.s / 2, marginTop: -s.s / 2, animationDelay: `${delay + 380 + s.d}ms` }}>
          <path d="M4 0C4.4 2.6 5.4 3.6 8 4C5.4 4.4 4.4 5.4 4 8C3.6 5.4 2.6 4.4 0 4C2.6 3.6 3.6 2.6 4 0Z" fill="currentColor" />
        </svg>
      ))}
    </span>
  );
}
