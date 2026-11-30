"use client";

import type { ReactNode } from "react";
import { useAfter } from "@/components/celebrate/parts";

/** A corner card: a hairline white card with a close button, closing by itself after a while. */
export function Card({ stayMs, onClose, children }: { stayMs: number; onClose: () => void; children: ReactNode }) {
  useAfter(stayMs, onClose);
  return (
    <div className="live-toast">
      <div className="live-toast-body">{children}</div>
      <button type="button" className="btn btn-quiet live-toast-x" aria-label="Close" onClick={onClose}>
        <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
          <path d="M6 6l12 12M18 6L6 18" />
        </svg>
      </button>
    </div>
  );
}
