"use client";

import { StampArt, stampHue } from "@/components/game/StampArt";
import type { Stamp } from "@/lib/game";
import { Announce, Obj, Rays, Shadow, withReplay } from "./parts";

/**
 * A new prize (about 1.4 seconds): the stamp drops in, flips once, lands with a small squash, rays burst in the stamp's
 * own colour and a few sparkles twinkle, then "You won ..." arrives. `onDone` runs when the person presses Nice.
 * Change `play` to run it again; pass `onReplay` to make the stamp a Play again button.
 */
function PrizeWonInner({ stamp, onDone, calm, onReplay }: { stamp: Stamp; onDone?: () => void; calm?: boolean; play?: number; onReplay?: () => void }) {
  const hue = `var(--g-${stampHue(stamp.id)})`;
  return (
    <div className={`cel-level${calm ? " cel-calm" : ""}`}>
      <Announce text={`You won ${stamp.name}`} />
      <div className="cel-badge-wrap cel-prize-wrap">
        <Rays color={hue} delay={520} />
        <Shadow className="cel-shadow-drop" />
        <Obj onReplay={onReplay} style={{ ["--hue" as string]: hue }}>
          <span className="cel-flip">
            <StampArt id={stamp.id} mark={stamp.mark} state="earned" px={112} />
            <svg className="cel-rim" viewBox="0 0 48 48" aria-hidden="true" focusable="false">
              <path d="M11.1 8.7 A20 20 0 0 1 36.9 8.7" fill="none" strokeWidth=".45" strokeLinecap="round" />
            </svg>
          </span>
        </Obj>
      </div>
      <p className="cel-line a-title a-title-md" style={{ animationDelay: "900ms" }}>
        You won {stamp.name}
      </p>
      <p className="cel-sub cel-line" style={{ animationDelay: "1000ms" }}>
        {stamp.how}
      </p>
      {onDone && (
        <button type="button" className="a-btn cel-keep" style={{ animationDelay: "1150ms" }} onClick={onDone}>
          Nice
        </button>
      )}
    </div>
  );
}

export const PrizeWon = withReplay(PrizeWonInner, "PrizeWon");
