import { hasConsentClient } from "@/lib/client/consent";

/*
 * What this browser last saw, so celebrations play once per event.
 * Two keys: the old game one (level, stamps, points) and a small live one (race place, medal week, goals and streak day).
 *
 * Two layers: an in-memory map that is always written (so a moment never replays within this page session, even when
 * storage is blocked or consent is not given), and localStorage, which is only written with "preferences" consent.
 * Reads prefer the in-memory entry, else storage.
 */

export type GameSeen = { level: number; stamps: string[]; points: number };
export type LiveSeen = { place: number | null; medalWeek: string | null; goalsDay: string | null; streakDay: string | null };

// `id` is "person:organization" (older browsers kept just the person).
const gameKey = (id: string) => `ot_game_seen:${id}`;
const liveKey = (id: string) => `ot_live_seen:${id}`;

// Page-session memory. Always written, regardless of consent or storage failures.
const memGame = new Map<string, GameSeen>();
const memLive = new Map<string, LiveSeen>();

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
    // Storage blocked or full: the app works the same, it just can't tell what is new across visits.
  }
}

export function readGameSeen(userId: string): GameSeen | null {
  const m = memGame.get(userId);
  if (m) return { level: m.level, stamps: [...m.stamps], points: m.points };
  const v = read(gameKey(userId)) as Partial<GameSeen> | null;
  if (!v || typeof v.level !== "number" || !Array.isArray(v.stamps) || typeof v.points !== "number") return null;
  return { level: v.level, stamps: v.stamps.filter((s): s is string => typeof s === "string"), points: v.points };
}
export function writeGameSeen(userId: string, seen: GameSeen) {
  memGame.set(userId, { level: seen.level, stamps: [...seen.stamps], points: seen.points });
  write(gameKey(userId), seen);
}

const text = (x: unknown) => (typeof x === "string" ? x : null);
export function readLiveSeen(userId: string): LiveSeen {
  const m = memLive.get(userId);
  if (m) return { ...m };
  const v = (read(liveKey(userId)) ?? {}) as Record<string, unknown>;
  return { place: typeof v.place === "number" ? v.place : null, medalWeek: text(v.medalWeek), goalsDay: text(v.goalsDay), streakDay: text(v.streakDay) };
}
export function writeLiveSeen(userId: string, seen: LiveSeen) {
  memLive.set(userId, { ...seen });
  write(liveKey(userId), seen);
}
