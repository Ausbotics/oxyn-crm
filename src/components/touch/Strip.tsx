"use client";

import { useEffect, useState, type ReactNode } from "react";

/** A short-lived strip: it shows for `ttl` ms, then folds away smoothly (height collapse) and removes itself. */
export function Strip({ ttl, children, className = "" }: { ttl: number; children: ReactNode; className?: string }) {
  const [out, setOut] = useState(false);
  const [gone, setGone] = useState(false);
  useEffect(() => {
    const a = window.setTimeout(() => setOut(true), ttl);
    const b = window.setTimeout(() => setGone(true), ttl + 520);
    return () => {
      window.clearTimeout(a);
      window.clearTimeout(b);
    };
  }, [ttl]);
  if (gone) return null;
  return (
    <div className={`tt-collapse tt-strip-wrap${className ? ` ${className}` : ""}`} data-out={out ? "fold" : undefined}>
      <div className="tt-collapse-in">
        <div className="tt-strip">{children}</div>
      </div>
    </div>
  );
}
