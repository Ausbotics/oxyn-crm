"use client";

import { POINTS_SENT } from "@/lib/game";
import { Announce } from "@/components/celebrate/parts";

export function SentButton({ done, n, onPress }: { done: boolean; n: number; onPress: () => void }) {
  return (
    <div className="sm-root sm-sent-wrap tt-sent">
      <span className="sm-anchor">
        <button
          type="submit"
          className="a-btn a-btn-lg sm-sent"
          data-done={done ? "" : undefined}
          aria-label={done ? "Marked as sent" : "I've sent it"}
          onClick={(e) => {
            if (done) {
              e.preventDefault();
              return;
            }
            onPress();
          }}
        >
          <span className="sm-sent-label" aria-hidden="true">
            I&apos;ve sent it
          </span>
          <svg className="sm-sent-check" viewBox="0 0 24 24" width="24" height="24" aria-hidden="true" focusable="false">
            <path d="M5 12.5l4.5 4.5L19 7" pathLength={1} fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        </button>
        {done && (
          <span className="sm-plus" key={n} aria-hidden="true">
            +{POINTS_SENT}
          </span>
        )}
      </span>
      {done && <Announce key={n} text={`Marked as sent. Plus ${POINTS_SENT} point.`} delay={0} />}
    </div>
  );
}
