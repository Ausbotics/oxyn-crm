"use client";

import type { ReactNode } from "react";
import { Announce, Obj, useAfter, withReplay } from "./parts";

/**
 * The compact corner card (about 0.6 seconds): slides in from the bottom right while its badge pops.
 * Use it when a full moment is too much. `placement="stage"` keeps it inside its parent (for the showroom).
 * `onDone` runs after `stayMs`, so the page can remove it. Change `play` to slide it in again;
 * pass `onReplay` to make the badge a Play again button.
 */
function CelebrateToastInner({
  badge,
  title,
  body,
  onDone,
  stayMs = 6000,
  placement = "corner",
  calm,
  onReplay,
}: {
  badge: ReactNode;
  title: string;
  body?: string;
  onDone?: () => void;
  stayMs?: number;
  placement?: "corner" | "stage";
  calm?: boolean;
  play?: number;
  onReplay?: () => void;
}) {
  useAfter(stayMs, onDone);
  return (
    <div className={`cel-toast cel-toast-${placement}${calm ? " cel-calm" : ""}`}>
      <Announce text={title} />
      <Obj onReplay={onReplay} className="cel-toast-badge">
        <span className="cel-pop-small">{badge}</span>
      </Obj>
      <span className="cel-toast-text">
        <b className="a-title">{title}</b>
        {body && <span>{body}</span>}
      </span>
      {onDone && (
        <button type="button" className="btn btn-quiet cel-toast-x" aria-label="Close" onClick={onDone}>
          <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
            <path d="M6 6l12 12M18 6L6 18" />
          </svg>
        </button>
      )}
    </div>
  );
}

export const CelebrateToast = withReplay(CelebrateToastInner, "CelebrateToast");
