"use client";

import { useState } from "react";
import { applyTheme } from "@/lib/client/theme";
import { THEME_OPTIONS, type Theme } from "@/lib/theme";

export function AppearanceSection({ theme: start }: { theme: Theme }) {
  const [theme, setTheme] = useState<Theme>(start);
  return (
    <section className="card">
      <div className="card-head"><h2>Light or dark</h2></div>
      <div className="card-pad form">
        <div className="theme-choices" role="group" aria-label="Appearance">
          {THEME_OPTIONS.map((o) => (
            <button
              key={o.value}
              type="button"
              className="theme-choice"
              aria-pressed={theme === o.value}
              onClick={() => {
                setTheme(o.value);
                applyTheme(o.value);
              }}
            >
              <span className={`theme-swatch theme-${o.value}`} aria-hidden="true" />
              <b>{o.label}</b>
              <span className="small faint">{o.hint}</span>
            </button>
          ))}
        </div>
      </div>
    </section>
  );
}
