import type { ReactNode } from "react";

/*
 * The small drawn pictures the app's frame uses: one for each page in the menu.
 * Flat, filled, two colours each (a colour and its darker edge), on a 26 x 26 grid.
 * The colours mean something: orange home, green leads, gold trophy, purple insights,
 * pink profile, teal team, grey account.
 */

function Draw({ children }: { children: ReactNode }) {
  return (
    <svg viewBox="0 0 26 26" fill="none" focusable="false" aria-hidden="true">
      {children}
    </svg>
  );
}

/** Home: an orange house with a darker door. */
export function ResultsIcon() {
  return (
    <Draw>
      <path d="M3 12 13 4l10 8v10a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1z" fill="#f08a24" />
      <path d="M10 23v-6h6v6" fill="#c96d12" />
    </Draw>
  );
}

/** Leads: a green envelope. */
export function LeadsIcon() {
  return (
    <Draw>
      <rect x="3" y="6" width="20" height="15" rx="3" fill="#2fa65a" />
      <path d="M3.5 8.5 13 15l9.5-6.5" stroke="#ffffff" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
    </Draw>
  );
}

/** Insights: three purple bars. */
export function InsightsIcon() {
  return (
    <Draw>
      <rect x="4" y="13" width="4" height="9" rx="2" fill="#7c5cd6" />
      <rect x="11" y="8" width="4" height="14" rx="2" fill="#7c5cd6" />
      <rect x="18" y="4" width="4" height="18" rx="2" fill="#7c5cd6" />
    </Draw>
  );
}

/** Leaderboard: a gold trophy. */
export function LeaderboardIcon() {
  return (
    <Draw>
      <path d="M6 4h14v6a7 7 0 0 1-14 0z" fill="#e8b100" />
      <rect x="10" y="17" width="6" height="3" fill="#c79600" />
      <rect x="7" y="20" width="12" height="3" rx="1.5" fill="#e8b100" />
    </Draw>
  );
}

/** Profile: a pink head and shoulders. */
export function ProfileIcon() {
  return (
    <Draw>
      <circle cx="13" cy="9" r="5" fill="#e0559b" />
      <path d="M3.5 23c1-5 5-7.5 9.5-7.5s8.5 2.5 9.5 7.5z" fill="#e0559b" />
    </Draw>
  );
}

/** Team: two teal people, one behind the other. */
export function TeamIcon() {
  return (
    <Draw>
      <circle cx="18" cy="9" r="3.6" fill="#0e7f7d" />
      <path d="M13 22c.6-4 3-6.3 6-6.3s5.4 2.3 6 6.3z" fill="#0e7f7d" />
      <circle cx="9.5" cy="9.5" r="4.2" fill="#14a3a1" />
      <path d="M1.5 23c.8-4.6 4-7 8-7s7.2 2.4 8 7z" fill="#14a3a1" />
    </Draw>
  );
}

/** Account: a grey cog. */
export function AccountIcon() {
  return (
    <Draw>
      <path
        d="M11 3h4l.6 3a8 8 0 0 1 2 1.2l2.9-1 2 3.4-2.3 2a8 8 0 0 1 0 2.8l2.3 2-2 3.4-2.9-1a8 8 0 0 1-2 1.2L15 23h-4l-.6-3a8 8 0 0 1-2-1.2l-2.9 1-2-3.4 2.3-2a8 8 0 0 1 0-2.8l-2.3-2 2-3.4 2.9 1a8 8 0 0 1 2-1.2z"
        fill="#9aa4b2"
      />
      <circle cx="13" cy="13" r="3.4" fill="#ffffff" />
    </Draw>
  );
}

/** The "Log an email" mark (white line, sits on the blue button). Kept under its old name so nothing else changes. */
export function PlaneIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" focusable="false" aria-hidden="true">
      {/* An envelope with a small plus at its corner: add an email to your list. */}
      <path d="M14.5 6.5H5a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-4.5" />
      <path d="m3.6 8 7.4 5.2L15 10.4" />
      <path d="M19 2.5v5M16.5 5h5" />
    </svg>
  );
}
