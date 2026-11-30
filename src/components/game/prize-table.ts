import type { CSSProperties } from "react";

export type PrizeHue = "coral" | "orange" | "sun" | "lime" | "green" | "teal" | "sky" | "blue" | "indigo" | "violet" | "magenta" | "rose";
export type PrizeState = "reached" | "passed" | "next" | "later";
export type PrizeSize = "sm" | "md" | "lg" | "xl";
export type Prize = { level: number; name: string; hue: PrizeHue };

/** The twenty prizes, one per level. Colours are spread round the wheel so neighbours never look alike. */
export const PRIZES: readonly Prize[] = [
  { level: 1, name: "Sprout", hue: "green" },
  { level: 2, name: "Ribbon", hue: "rose" },
  { level: 3, name: "Bell", hue: "sun" },
  { level: 4, name: "Compass", hue: "sky" },
  { level: 5, name: "Lantern", hue: "coral" },
  { level: 6, name: "Kite", hue: "violet" },
  { level: 7, name: "Anchor", hue: "teal" },
  { level: 8, name: "Key", hue: "indigo" },
  { level: 9, name: "Trophy", hue: "orange" },
  { level: 10, name: "Star", hue: "lime" },
  { level: 11, name: "Crown", hue: "magenta" },
  { level: 12, name: "Comet", hue: "blue" },
  { level: 13, name: "Feather", hue: "rose" },
  { level: 14, name: "Rocket", hue: "orange" },
  { level: 15, name: "Lighthouse", hue: "sky" },
  { level: 16, name: "Mountain", hue: "lime" },
  { level: 17, name: "Planet", hue: "teal" },
  { level: 18, name: "Moon", hue: "indigo" },
  { level: 19, name: "Gem", hue: "magenta" },
  { level: 20, name: "Sun", hue: "sun" },
];

export type PrizeLook = Prize & {
  /** Which of the twenty drawings this level wears (0 to 19). */
  art: number;
  /** How many times round the set: 0 for Levels 1 to 20, 1 for 21 to 40 (a ring of beads), 2 adds a line, and so on. */
  lap: number;
  /** The name with its "+N" when it is a repeat: "Sprout" or "Sprout +1". */
  title: string;
  /** The name in words for screen readers: "Sprout" or "Sprout, with a ring of beads". */
  words: string;
};

/** The prize for any level. Past the last one the twenty start again, each ringed with beads. */
export function prizeFor(level: number): PrizeLook {
  const n = Math.max(1, Math.floor(level) || 1);
  const art = (n - 1) % PRIZES.length;
  const lap = Math.floor((n - 1) / PRIZES.length);
  const base = PRIZES[art];
  const trim = lap === 0 ? "" : lap === 1 ? "with a ring of beads" : lap === 2 ? "with a ring of beads and a line" : "with a ring of beads and two lines";
  return { level: n, name: base.name, hue: base.hue, art, lap, title: lap ? `${base.name} +${lap}` : base.name, words: trim ? `${base.name}, ${trim}` : base.name };
}

/** The colour properties a prize (or anything coloured by a prize, such as a bar) reads. */
export function hueStyle(hue: PrizeHue): CSSProperties {
  return { "--lv-hue": `var(--g-${hue})`, "--lv-wash": `var(--g-${hue}-wash)`, "--lv-ink": `var(--g-${hue}-ink)` } as CSSProperties;
}
