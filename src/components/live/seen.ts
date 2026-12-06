import { hasConsentClient } from "@/lib/client/consent";

export type GameSeen = { level: number; stamps: string[]; points: number };
export type LiveSeen = { place: number | null; medalWeek: string | null; goalsDay: string | null; streakDay: string | null };

const gameKey = (id: string) => `oxyn_game_seen:${id}`;
const liveKey = (id: string) => `oxyn_live_seen:${id}`;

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
    if (!hasConsentClient("preferences")) return;
    window.localStorage.setItem(key, JSON.stringify(value));
  } catch {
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
