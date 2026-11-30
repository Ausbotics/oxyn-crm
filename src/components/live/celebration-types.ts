import type { ComponentType } from "react";
import type { Stamp, Level } from "@/lib/game";

export type Kind = "league" | "tier" | "medal" | "prize" | "goals" | "race" | "streak";
export type Item = { id: number; play: number } & (
  | { kind: "league"; level: number }
  | { kind: "tier"; level: number }
  | { kind: "medal"; place: 1 | 2 | 3 }
  | { kind: "prize"; stamp: Stamp }
  | { kind: "goals" }
  | { kind: "race"; from: number; to: number }
  | { kind: "streak"; days: number }
);
export type NewItem = Item extends infer T ? (T extends Item ? Omit<T, "id" | "play"> : never) : never;
export type ItemOf<K extends Kind> = Extract<Item, { kind: K }>;

/** What every overlay or corner card receives. */
export type ViewProps<K extends Kind> = { item: ItemOf<K>; level: Level; calm: boolean; onClose: () => void; onReplay: () => void };

/**
 * One entry per celebration. `priority`: who goes first when several wait (lower first). `overlay`: takes over the screen
 * (one at a time). `toast`: a small corner card (at most two together). An entry with neither draws nothing.
 */
export type CelebrationKind<K extends Kind> = {
  priority: number;
  label: (item: ItemOf<K>) => string;
  overlay?: ComponentType<ViewProps<K>>;
  toast?: ComponentType<ViewProps<K>>;
};
export type CelebrationRegistry = { [K in Kind]: CelebrationKind<K> };
