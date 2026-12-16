"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { wantsCalm } from "@/components/celebrate/parts";
import type { ServerFacts } from "@/components/game/GameData";
import { workOut } from "@/components/game/useMyGame";
import { STAMPS, dayKey, leagueFor, sendDays, type Level } from "@/lib/game";
import { playSound } from "@/lib/client/sounds";
import { todaysGoals } from "@/lib/goals";
import { CELEBRATION_KINDS } from "./celebration-kinds";
import type { Item, NewItem } from "./celebration-types";
import type { LiveState } from "./data";
import { fillBar } from "./PointsChip";
import {
  readGameSeen,
  readLiveSeen,
  writeGameSeen,
  writeLiveSeen,
} from "./seen";
import { markCelebrationSeen } from "@/app/celebration-actions";

const isOverlay = (i: Item) => !!CELEBRATION_KINDS[i.kind].overlay;
const rank = (i: Item) => CELEBRATION_KINDS[i.kind].priority;
const best = (items: Item[]) =>
  items.reduce<Item | null>(
    (a, b) =>
      !a || rank(b) < rank(a) || (rank(b) === rank(a) && b.id < a.id) ? b : a,
    null,
  );

const GAP_MS = 300;
const FIRST_MS = 450;
const MAX_TOASTS = 2;
const TRY_VALUES = [
  "league",
  "tier",
  "prize",
  "points",
  "streak",
  "race",
  "medal",
  "goals",
] as const;

export type LiveCelebrationsProps = {
  userId: string;
  total: number;
  level: Level;
  facts: ServerFacts;
  times: string[];
  live: LiveState;
};

export function useLiveCelebrations({
  userId,
  total,
  level,
  facts,
  times,
  live,
}: LiveCelebrationsProps) {
  const [queue, setQueue] = useState<Item[]>([]);
  const [overlay, setOverlay] = useState<Item | null>(null);
  const [toasts, setToasts] = useState<Item[]>([]);
  const [chip, setChip] = useState<{ n: number; by: number } | null>(null);
  const [calm, setCalm] = useState(false);
  const [tick, setTick] = useState(0);
  const nextId = useRef(1);
  const closedAt = useRef(0);
  const prev = useRef<{
    seenId: string;
    total: number;
    level: number;
    progress: number;
    sentToday: boolean;
  } | null>(null);
  const tried = useRef(false);

  useEffect(() => setCalm(wantsCalm()), []);

  const key = JSON.stringify([
    userId,
    total,
    level.level,
    level.progress,
    facts,
    times,
    live,
  ]);
  useEffect(() => {
    const add: NewItem[] = [];
    const today = dayKey(new Date());
    const seenId = live.orgId ? `${userId}:${live.orgId}` : userId;
    const before = prev.current?.seenId === seenId ? prev.current : null;
    const gameSeen = readGameSeen(seenId);
    const liveSeen = readLiveSeen(seenId);
    // The server remembers daily/weekly celebrations per person (celebrations_seen), so one seen on another
    // device or in another browser doesn't play again. Fold that into what this browser remembers.
    for (const s of live.seen ?? []) {
      if (s.kind === "goals" && s.period === today) liveSeen.goalsDay = today;
      if (s.kind === "streak" && s.period === today) liveSeen.streakDay = today;
      if (s.kind === "medal" && s.period === live.weekKey)
        liveSeen.medalWeek = live.weekKey;
    }
    const remember = (kind: "goals" | "streak" | "medal", period: string) =>
      void markCelebrationSeen(kind, period).catch(() => undefined);
    const game = workOut(facts, times);
    const sentToday = sendDays(times).has(today);
    const goals = todaysGoals({
      sentTimes: times,
      leadTimes: live.leadTimes,
    }).slice(0, 2);
    const goalsDoneToday =
      goals.length === 2 &&
      goals.every((g) => g.done) &&
      liveSeen.goalsDay === today;

    if (gameSeen && level.level > gameSeen.level) {
      add.push({
        kind:
          leagueFor(level.level).leagueIndex >
          leagueFor(gameSeen.level).leagueIndex
            ? "league"
            : "tier",
        level: level.level,
      });
    }
    const stampsNow = game.earned.map((s) => s.id);
    if (gameSeen)
      for (const s of game.earned)
        if (!gameSeen.stamps.includes(s.id))
          add.push({ kind: "prize", stamp: s });

    if (before && total > before.total && !goalsDoneToday) {
      setChip((c) => ({ n: (c?.n ?? 0) + 1, by: total - before.total }));
      fillBar(before.progress, level.progress, level.level > before.level);
    }
    if (
      before &&
      !before.sentToday &&
      sentToday &&
      game.streak > 0 &&
      liveSeen.streakDay !== today
    ) {
      add.push({ kind: "streak", days: game.streak });
      liveSeen.streakDay = today;
      remember("streak", today);
    }
    if (
      live.position !== null &&
      liveSeen.place !== null &&
      live.position < liveSeen.place
    )
      add.push({ kind: "race", from: liveSeen.place, to: live.position });
    liveSeen.place = live.position;
    if (liveSeen.medalWeek !== live.weekKey) {
      if (live.lastWeekPlace) {
        add.push({ kind: "medal", place: live.lastWeekPlace });
        remember("medal", live.weekKey);
      }
      liveSeen.medalWeek = live.weekKey;
    }
    if (
      goals.length === 2 &&
      goals.every((g) => g.done) &&
      liveSeen.goalsDay !== today
    ) {
      add.push({ kind: "goals" });
      liveSeen.goalsDay = today;
      remember("goals", today);
    }

    if (
      process.env.NODE_ENV !== "production" &&
      !tried.current &&
      window.location.pathname === "/graphics"
    ) {
      tried.current = true;
      const wanted = (
        new URLSearchParams(window.location.search).get("try") ?? ""
      )
        .split(",")
        .map((s) => s.trim());
      const all = wanted.includes("all");
      const on = (k: string) => all || wanted.includes(k);
      if (on("league")) add.push({ kind: "league", level: level.level });
      if (on("tier")) add.push({ kind: "tier", level: level.level });
      if (on("prize"))
        add.push({
          kind: "prize",
          stamp: STAMPS.find((s) => s.id === "streak-5") ?? STAMPS[0],
        });
      if (on("medal")) add.push({ kind: "medal", place: 2 });
      if (on("goals")) add.push({ kind: "goals" });
      if (on("race")) add.push({ kind: "race", from: 3, to: 2 });
      if (on("streak"))
        add.push({ kind: "streak", days: Math.max(1, game.streak || 5) });
      if (on("points")) {
        setChip((c) => ({ n: (c?.n ?? 0) + 1, by: 4 }));
        fillBar(level.progress, Math.min(1, level.progress + 0.2), false);
      }
    }

    writeGameSeen(seenId, {
      level: Math.max(level.level, gameSeen?.level ?? 0),
      stamps: Array.from(new Set([...(gameSeen?.stamps ?? []), ...stampsNow])),
      points: total,
    });
    writeLiveSeen(seenId, liveSeen);
    prev.current = {
      seenId,
      total,
      level: level.level,
      progress: level.progress,
      sentToday,
    };
    for (const a of add) {
      if (a.kind === "league" || a.kind === "tier" || a.kind === "prize")
        playSound("levelup");
      else if (a.kind === "goals") playSound("success");
    }
    if (add.length)
      setQueue((q) => [
        ...q,
        ...add.map((a) => ({ ...a, id: nextId.current++, play: 0 }) as Item),
      ]);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);

  useEffect(() => {
    if (!queue.length) return;
    const waitingOverlay = queue.filter(isOverlay);
    if (!overlay && waitingOverlay.length) {
      const wait = closedAt.current
        ? Math.max(0, GAP_MS - (Date.now() - closedAt.current))
        : FIRST_MS;
      const t = window.setTimeout(
        () => {
          if (document.querySelector("dialog[open]")) {
            setTick((n) => n + 1);
            return;
          }
          const pick = best(waitingOverlay);
          if (!pick) return;
          setOverlay(pick);
          setQueue((q) => q.filter((i) => i.id !== pick.id));
        },
        document.querySelector("dialog[open]") ? 600 : wait,
      );
      return () => window.clearTimeout(t);
    }
    if (!overlay && !waitingOverlay.length && toasts.length < MAX_TOASTS) {
      const pick = best(queue);
      if (pick) {
        setToasts((t) => [...t, pick]);
        setQueue((q) => q.filter((i) => i.id !== pick.id));
      }
    }
  }, [queue, overlay, toasts, tick]);

  const closeOverlay = useCallback(() => {
    closedAt.current = Date.now();
    setOverlay(null);
  }, []);
  const closeToast = useCallback(
    (id: number) => setToasts((t) => t.filter((i) => i.id !== id)),
    [],
  );
  const bump = (id: number) => {
    const f = (i: Item) => (i.id === id ? { ...i, play: i.play + 1 } : i);
    setOverlay((o) => (o ? f(o) : o));
    setToasts((t) => t.map(f));
  };

  return {
    overlay,
    toasts,
    chip,
    calm,
    closeOverlay,
    closeToast,
    bump,
    clearChip: (n: number) => setChip((c) => (c && c.n === n ? null : c)),
  };
}
