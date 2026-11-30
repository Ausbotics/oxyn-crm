import type { ReactNode } from "react";

/* More menu pictures, in the same flat two-colour style as ShellIcons.tsx (26 x 26 grid). */

function Draw({ children }: { children: ReactNode }) {
  return (
    <svg viewBox="0 0 26 26" fill="none" focusable="false" aria-hidden="true">
      {children}
    </svg>
  );
}

/** Shared: a sky-blue paper with a darker arrow going out. */
export function ShareIcon() {
  return (
    <Draw>
      <rect x="4" y="5" width="14" height="17" rx="2.5" fill="#1cb0f6" />
      <path d="M13 13h9m0 0-3.2-3.2M22 13l-3.2 3.2" stroke="#1180b8" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
    </Draw>
  );
}

/** Settings: a grey cog with a darker centre. */
export function SettingsIcon() {
  return (
    <Draw>
      <path
        d="M11.2 3h3.6l.6 2.7 2.3 1 2.4-1.5 2.5 2.5-1.5 2.4 1 2.3 2.7.6v3.6l-2.7.6-1 2.3 1.5 2.4-2.5 2.5-2.4-1.5-2.3 1-.6 2.7h-3.6l-.6-2.7-2.3-1-2.4 1.5-2.5-2.5 1.5-2.4-1-2.3L3 14.8v-3.6l2.7-.6 1-2.3-1.5-2.4 2.5-2.5 2.4 1.5 2.3-1z"
        fill="#8a97a8"
      />
      <circle cx="13" cy="13" r="3.6" fill="#5d6a7b" />
    </Draw>
  );
}

/** Platform: a deep-blue globe with a darker band. */
export function PlatformIcon() {
  return (
    <Draw>
      <circle cx="13" cy="13" r="10" fill="#3b6fd8" />
      <path d="M3.5 10h19M3.5 16h19" stroke="#244fa8" strokeWidth="2" />
      <path d="M13 3c3 3 3 17 0 20M13 3c-3 3-3 17 0 20" stroke="#244fa8" strokeWidth="2" fill="none" />
    </Draw>
  );
}
