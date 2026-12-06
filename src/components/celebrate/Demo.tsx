"use client";

import { useState, type ReactNode } from "react";

export type DemoApi = { done: () => void; ended: boolean; play: number; replay: () => void };

export function Demo({ title, text, timing, children }: { title: string; text: string; timing: string; children: (api: DemoApi) => ReactNode }) {
  const [play, setPlay] = useState(0);
  const [ended, setEnded] = useState(false);
  const replay = () => {
    setEnded(false);
    setPlay((r) => r + 1);
  };
  return (
    <section className="a-card cel-card" aria-label={title}>
      <div className="cel-card-head">
        <div>
          <h3 className="a-title a-title-md">
            {title} <span className="cel-timing">{timing}</span>
          </h3>
          <p className="cel-desc">{text}</p>
        </div>
        <button type="button" className="a-btn a-btn-ghost cel-play" onClick={replay}>
          Play again
        </button>
      </div>
      <div className="cel-stage">{children({ done: () => setEnded(true), ended, play, replay })}</div>
    </section>
  );
}
