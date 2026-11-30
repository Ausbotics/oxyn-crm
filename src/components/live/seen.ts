import { hasConsentClient } from "@/lib/client/consent";

/*
 * What this browser last saw, kept in localStorage so celebrations play once per event.
 * Two keys: the old game one (level, stamps, points) and a small live one (race place, medal week, goals and streak day).
 */

export type GameSeen = { level: number; stamps: string[]; points: number };
export type LiveSeen = { place: number | null; medalWeek: string | null; goalsDay: string | null; streakDay: string | null };

// `id` is "person:organization" (older browsers kept just the person).
const gameKey = (id: string) => `ot_game_seen:${id}`;
const liveKey = (id: string) => `ot_live_seen:${id}`;

function read(key: string): unknown {
  try {
    const raw = window.localStorage.getItem(key);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}
function write(key: string, value: unknown) {
  try {
    if (!hasConsentClient("preferences")) return; // not allowed to remember what was seen
    window.localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Storage blocked or full: the app works the same, it just can't tell what is new.
  }
}

export function readGameSeen(userId: string): GameSeen | null {
  const v = read(gameKey(userId)) as Partial<GameSeen> | null;
  if (!v || typeof v.level !== "number" || !Array.isArray(v.stamps) || typeof v.points !== "number") return null;
  return { level: v.level, stamps: v.stamps.filter((s): s is string => typeof s === "string"), points: v.points };
}
export const writeGameSeen = (userId: string, seen: GameSeen) => write(gameKey(userId), seen);

const text = (x: unknown) => (typeof x === "string" ? x : null);
export function readLiveSeen(userId: string): LiveSeen {
  const v = (read(liveKey(userId)) ?? {}) as Record<string, unknown>;
  return { place: typeof v.place === "number" ? v.place : null, medalWeek: text(v.medalWeek), goalsDay: text(v.goalsDay), streakDay: text(v.streakDay) };
}
export const writeLiveSeen = (userId: string, seen: LiveSeen) => write(liveKey(userId), seen);
