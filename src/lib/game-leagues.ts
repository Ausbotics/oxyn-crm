/* Leagues. See game.ts for the whole set. Nothing here reads the database. */

import { LEVELS } from "./game-levels";

// ---------- Leagues ----------
// The 20 levels are climbed as leagues: Bronze, Silver, Gold and so on, each in three tiers (III, then II, then I).
// Titan and Legend are single steps. Points and thresholds are untouched; this only names the steps.

export const LEAGUES = [
  { id: "bronze", name: "Bronze", tiers: 3, firstLevel: 1 },
  { id: "silver", name: "Silver", tiers: 3, firstLevel: 4 },
  { id: "gold", name: "Gold", tiers: 3, firstLevel: 7 },
  { id: "crystal", name: "Crystal", tiers: 3, firstLevel: 10 },
  { id: "master", name: "Master", tiers: 3, firstLevel: 13 },
  { id: "champion", name: "Champion", tiers: 3, firstLevel: 16 },
  { id: "titan", name: "Titan", tiers: 1, firstLevel: 19 },
  { id: "legend", name: "Legend", tiers: 1, firstLevel: 20 },
] as const;

export type LeagueId = (typeof LEAGUES)[number]["id"];

const ROMAN = ["", "I", "II", "III"];

export type League = {
  /** The level this describes. */
  level: number;
  league: LeagueId;
  /** "Gold" */
  leagueName: string;
  /** 0 to 7: where the league sits in LEAGUES. */
  leagueIndex: number;
  /** 3, 2 or 1 (3 is the lowest step). 0 for the single-step leagues. */
  tier: number;
  /** "II", or "" for a single-step league. */
  tierLabel: string;
  /** "Gold II", or just "Legend". */
  name: string;
  /** CSS colours for this league (tokens from leagues.css). */
  color: { main: string; edge: string; light: string };
  /** The step after this one, e.g. "Gold I" or "Crystal III". null once you are a Legend. */
  nextName: string | null;
  /** True when this level is the first step of its league (you just entered it). */
  isNewLeague: boolean;
  /** True when the next step is the first step of a different league. */
  nextIsNewLeague: boolean;
};

function leagueIndexOf(level: number): number {
  let i = 0;
  while (i + 1 < LEAGUES.length && level >= LEAGUES[i + 1].firstLevel) i++;
  return i;
}

function stepName(level: number): string {
  const L = LEAGUES[leagueIndexOf(Math.max(1, level))];
  if (L.tiers === 1) return L.name;
  return `${L.name} ${ROMAN[L.tiers - (Math.max(1, level) - L.firstLevel)]}`;
}

/** The league step for a level: leagueFor(8).name is "Gold II". Past level 20 you stay a Legend. */
export function leagueFor(level: number): League {
  const lv = Math.max(1, Math.floor(level));
  const i = leagueIndexOf(lv);
  const L = LEAGUES[i];
  const tier = L.tiers === 1 ? 0 : L.tiers - (lv - L.firstLevel);
  const nextLeagueIndex = leagueIndexOf(lv + 1);
  return {
    level: lv,
    league: L.id,
    leagueName: L.name,
    leagueIndex: i,
    tier,
    tierLabel: tier ? ROMAN[tier] : "",
    name: stepName(lv),
    color: { main: `var(--lg-${L.id})`, edge: `var(--lg-${L.id}-edge)`, light: `var(--lg-${L.id}-light)` },
    nextName: lv >= LEVELS.length ? null : stepName(lv + 1),
    isNewLeague: lv === L.firstLevel,
    nextIsNewLeague: lv < LEVELS.length && nextLeagueIndex !== i,
  };
}

