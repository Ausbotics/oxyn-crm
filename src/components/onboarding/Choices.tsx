"use client";

import type { ReactNode } from "react";

export type Option = { value: string; title: string; sub?: string; tag?: string; icon?: ReactNode };

/** Big tappable cards. Real radio buttons underneath, so arrow keys move between cards and screen readers hear a group. */
export function ChoiceGroup({
  name,
  labelId,
  options,
  value,
  onChange,
  compact,
}: {
  name: string;
  labelId: string;
  options: readonly Option[];
  value: string | null;
  onChange: (value: string) => void;
  compact?: boolean;
}) {
  return (
    <div className={`ob-choices${compact ? " is-compact" : ""}`} role="radiogroup" aria-labelledby={labelId}>
      {options.map((o) => (
        <label key={o.value} className="ob-choice">
          <input type="radio" name={name} value={o.value} checked={value === o.value} onChange={() => onChange(o.value)} />
          <span className="ob-face">
            {o.icon && <span className="ob-ico" aria-hidden="true">{o.icon}</span>}
            <span className="ob-txt">
              <b>{o.title}</b>
              {o.sub && <small>{o.sub}</small>}
            </span>
            {o.tag && <span className="ob-tag">{o.tag}</span>}
          </span>
        </label>
      ))}
    </div>
  );
}

const svg = { viewBox: "0 0 24 24", width: 26, height: 26, fill: "none", stroke: "currentColor", strokeWidth: 1.8, strokeLinecap: "round", strokeLinejoin: "round", focusable: false } as const;

export const BellIcon = () => (
  <svg {...svg}><path d="M6 16V11a6 6 0 0 1 12 0v5l1.5 2h-15L6 16Z" /><path d="M10 21h4" /></svg>
);
export const BellOffIcon = () => (
  <svg {...svg}><path d="M6 16V11a6 6 0 0 1 9-5.2M18 11v5l1.5 2H8" /><path d="M10 21h4M4 4l16 16" /></svg>
);
export const CalendarIcon = ({ n }: { n: number }) => (
  <svg {...svg}><rect x="4" y="5" width="16" height="15" rx="3" /><path d="M4 10h16M9 3v4M15 3v4" /><text x="12" y="17.2" textAnchor="middle" fontSize="7.5" fontWeight="600" fill="currentColor" stroke="none">{n}</text></svg>
);
export const EnvelopesIcon = () => (
  <svg {...svg}><rect x="3" y="8" width="14" height="10" rx="2.5" /><path d="m4 10 6 4.5 6-4.5" /><path d="M8 5h11a2 2 0 0 1 2 2v7" /></svg>
);

/** A little row of flames: more lit flames for a bigger daily goal. */
export function FlameScale({ lit }: { lit: 1 | 2 | 3 | 4 }) {
  return (
    <svg viewBox="0 0 40 16" width="40" height="16" focusable="false" aria-hidden="true">
      {[0, 1, 2, 3].map((i) => (
        <g key={i} transform={`translate(${i * 10} 1)`}>
          <path className={i < lit ? "ob-flame is-lit" : "ob-flame"} d="M5 0c.6 3.4 4 5 4 9.4a4 4 0 0 1-8 0c0-1.7.7-2.8 1.5-3.6 0 1.7.8 2.6 1.6 2.6C3.7 5.5 3.4 2.6 5 0Z" />
        </g>
      ))}
    </svg>
  );
}

/** A tiny picture of the app, in light or dark, for the "how it looks" cards. */
export function LookPreview({ mode }: { mode: "light" | "dark" | "system" }) {
  const half = (m: "light" | "dark") => (
    <g className={`ob-pv-${m}`}>
      <rect className="pv-bg" width="60" height="44" />
      <rect className="pv-side" width="14" height="44" />
      <rect className="pv-dot" x="3" y="4" width="8" height="4" rx="2" />
      <rect className="pv-card" x="18" y="6" width="38" height="14" rx="3" />
      <rect className="pv-blue" x="21" y="10" width="14" height="3" rx="1.5" />
      <rect className="pv-card" x="18" y="24" width="38" height="14" rx="3" />
      <rect className="pv-line" x="21" y="28" width="22" height="3" rx="1.5" />
    </g>
  );
  return (
    <svg className="ob-preview" viewBox="0 0 60 44" width="60" height="44" aria-hidden="true" focusable="false">
      <defs>
        <clipPath id="ob-left"><rect width="30" height="44" /></clipPath>
        <clipPath id="ob-right"><rect x="30" width="30" height="44" /></clipPath>
      </defs>
      {mode === "system" ? (
        <>
          <g clipPath="url(#ob-left)">{half("light")}</g>
          <g clipPath="url(#ob-right)">{half("dark")}</g>
        </>
      ) : (
        half(mode)
      )}
    </svg>
  );
}
