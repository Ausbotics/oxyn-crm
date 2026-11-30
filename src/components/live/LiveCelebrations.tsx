"use client";

import type { Level } from "@/lib/game";
import type { ServerFacts } from "@/components/game/GameData";
import { CELEBRATION_KINDS } from "./celebration-kinds";
import type { ItemOf } from "./celebration-types";
import type { LiveState } from "./data";
import { Overlay } from "./Overlay";
import { PointsChip } from "./PointsChip";
import { OverlayBody, Toast } from "./LiveToast";
import { useLiveCelebrations } from "./useLiveCelebrations";

type Props = {
  userId: string;
  total: number;
  level: Level;
  facts: ServerFacts;
  times: string[];
  live: LiveState;
};

/** Plays the real celebrations, every time the moment happens. Mounted once in the app layout. Detection is in `useLiveCelebrations`, the kinds in `CELEBRATION_KINDS`. */
export function LiveCelebrations(props: Props) {
  const { level } = props;
  const { overlay, toasts, chip, calm, closeOverlay, closeToast, bump, clearChip } = useLiveCelebrations(props);
  const labelOf = (o: NonNullable<typeof overlay>) => (CELEBRATION_KINDS[o.kind].label as (i: ItemOf<typeof o.kind>) => string)(o as never);

  return (
    <>
      {chip && <PointsChip key={chip.n} by={chip.by} calm={calm} onDone={() => clearChip(chip.n)} />}
      {overlay && (
        <Overlay key={overlay.id} label={labelOf(overlay)} onClose={closeOverlay}>
          <OverlayBody item={overlay} level={level} calm={calm} onClose={closeOverlay} onReplay={() => bump(overlay.id)} />
        </Overlay>
      )}
      {toasts.length > 0 && (
        <div className="live-toasts">
          {toasts.map((t) => (
            <Toast key={t.id} item={t} level={level} calm={calm} onClose={() => closeToast(t.id)} onReplay={() => bump(t.id)} />
          ))}
        </div>
      )}
    </>
  );
}
