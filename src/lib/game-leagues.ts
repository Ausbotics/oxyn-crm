import { LEVELS } from "./game-levels";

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
  level: number;
  league: LeagueId;
  leagueName: string;
  leagueIndex: number;
  tier: number;
  tierLabel: string;
  name: string;
  color: { main: string; edge: string; light: string };
  nextName: string | null;
  isNewLeague: boolean;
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

