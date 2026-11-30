"use client";

import type { ComponentType } from "react";
import type { Level } from "@/lib/game";
import { CELEBRATION_KINDS } from "./celebration-kinds";
import type { Item, ViewProps } from "./celebration-types";

type Props = { item: Item; level: Level; calm: boolean; onClose: () => void; onReplay: () => void };

/** A corner card for one waiting celebration: whatever its registry entry draws. */
export function Toast({ item, ...rest }: Props) {
  const View = CELEBRATION_KINDS[item.kind].toast as ComponentType<ViewProps<never>> | undefined;
  return View ? <View item={item as never} {...rest} /> : null;
}

/** The centred card for one celebration (league, prize or medal). */
export function OverlayBody({ item, ...rest }: Props) {
  const View = CELEBRATION_KINDS[item.kind].overlay as ComponentType<ViewProps<never>> | undefined;
  return View ? <View item={item as never} {...rest} /> : null;
}
