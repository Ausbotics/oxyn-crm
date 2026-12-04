import type { ReactNode } from "react";

/*
 * Quiet line icons for the side menu: one stroke weight, drawn in the text colour, on a 24 x 24 grid.
 * (The flat two-colour drawings in ShellIcons stay for the landing page mock and other playful spots.)
 */

function Line({ children }: { children: ReactNode }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" focusable="false" aria-hidden="true">
      {children}
    </svg>
  );
}

export function HomeLine() {
  return (
    <Line>
      <path d="M4 10.5 12 4l8 6.5V19a1 1 0 0 1-1 1h-4.5v-5.5h-5V20H5a1 1 0 0 1-1-1z" />
    </Line>
  );
}

export function LeadsLine() {
  return (
    <Line>
      <rect x="3.5" y="5.5" width="17" height="13" rx="2.5" />
      <path d="m4.5 7.5 7.5 5.5 7.5-5.5" />
    </Line>
  );
}

export function InsightsLine() {
  return (
    <Line>
      <path d="M5 20V11M12 20V5M19 20v-6" />
    </Line>
  );
}

export function TrophyLine() {
  return (
    <Line>
      <path d="M8 4.5h8V10a4 4 0 0 1-8 0z" />
      <path d="M8 6.5H5.5a.5.5 0 0 0-.5.5v.5A3 3 0 0 0 8 10.5M16 6.5h2.5a.5.5 0 0 1 .5.5v.5a3 3 0 0 1-3 3" />
      <path d="M12 14v3.5M8.5 20h7M10 17.5h4" />
    </Line>
  );
}

export function ProfileLine() {
  return (
    <Line>
      <circle cx="12" cy="8.5" r="3.5" />
      <path d="M5 19.5c1.2-3.2 3.8-4.8 7-4.8s5.8 1.6 7 4.8" />
    </Line>
  );
}

export function TeamLine() {
  return (
    <Line>
      <circle cx="9" cy="9" r="3" />
      <path d="M3.5 19c.9-2.8 2.9-4.2 5.5-4.2s4.6 1.4 5.5 4.2" />
      <path d="M15.5 6.3a3 3 0 0 1 0 5.4M17.5 14.9c1.4.6 2.4 1.9 3 4.1" />
    </Line>
  );
}

export function SharedLine() {
  return (
    <Line>
      <circle cx="17.5" cy="6" r="2.5" />
      <circle cx="6.5" cy="12" r="2.5" />
      <circle cx="17.5" cy="18" r="2.5" />
      <path d="m8.7 10.8 6.6-3.6M8.7 13.2l6.6 3.6" />
    </Line>
  );
}

export function SettingsLine() {
  return (
    <Line>
      <circle cx="12" cy="12" r="3" />
      <path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z" />
    </Line>
  );
}

export function PlatformLine() {
  return (
    <Line>
      <path d="M12 3.5 19 6v5.5c0 4.2-2.9 7.6-7 9-4.1-1.4-7-4.8-7-9V6z" />
      <path d="m9 12 2 2 4-4" />
    </Line>
  );
}

export function TemplatesLine() {
  return (
    <Line>
      <path d="M6 3.5h8l4 4V19a1.5 1.5 0 0 1-1.5 1.5h-10A1.5 1.5 0 0 1 5 19V5A1.5 1.5 0 0 1 6 3.5z" />
      <path d="M14 3.5V8h4M8.5 12.5h7M8.5 16h5" />
    </Line>
  );
}
