import type { ReactNode } from "react";

/*
 * Small flat drawings for the landing page, drawn like the app's menu pictures (ShellIcons.tsx):
 * a 26 x 26 grid, one colour and its darker edge, white details. The colour says what the thing is:
 * green leads, orange streaks, gold points. The small one-colour glyphs at the end are for controls.
 */

function Draw({ children, size = 26 }: { children: ReactNode; size?: number }) {
  return (
    <svg viewBox="0 0 26 26" width={size} height={size} fill="none" focusable="false" aria-hidden="true">
      {children}
    </svg>
  );
}

/** A lead contacted: a green round tile with a white envelope and a small tick. */
export function LeadDoneIcon({ size }: { size?: number }) {
  return (
    <Draw size={size}>
      <rect x="2" y="2" width="22" height="22" rx="7" fill="#2fa65a" />
      <path d="M2 16.5V17a7 7 0 0 0 7 7h8a7 7 0 0 0 7-7v-.5c0 3.9-3.1 7-7 7H9c-3.9 0-7-3.1-7-7z" fill="#1f7f42" />
      <rect x="6.5" y="8" width="13" height="9.5" rx="2" stroke="#ffffff" strokeWidth="1.7" />
      <path d="m7.2 9.2 5.8 4.2 5.8-4.2" stroke="#ffffff" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" />
    </Draw>
  );
}

/** Streaks: an orange flame. */
export function FlameIcon({ size, light = false }: { size?: number; light?: boolean }) {
  return (
    <Draw size={size}>
      <path
        d="M13 2.5c1.2 4 6.5 6.3 6.5 12.6a6.5 6.5 0 0 1-13 0c0-2.3 1-4 2.3-5.2.2 1.8 1.2 2.8 2.1 3C10.7 9.4 11.3 5.6 13 2.5z"
        fill={light ? "#ffffff" : "#f08a24"}
      />
      {!light && <path d="M13 13c.8 2 3 2.8 3 5a3 3 0 0 1-6 0c0-1.3.6-2 1.2-2.6.3.9.8 1.2 1.2 1.3-.3-1.4-.1-2.6.6-3.7z" fill="#c96d12" />}
    </Draw>
  );
}

/** A star, for points. */
export function StarIcon({ size }: { size?: number }) {
  return (
    <Draw size={size}>
      <path d="m13 3 3 6.2 6.8.9-5 4.7 1.3 6.7L13 18.3l-6.1 3.2 1.3-6.7-5-4.7 6.8-.9z" fill="#f5c000" />
      <path d="m13 3 3 6.2 6.8.9-5 4.7 1.3 6.7L13 18.3z" fill="#c79600" opacity=".35" />
    </Draw>
  );
}

/** Small line icons for controls (play and pause). */
export function PlayGlyph() {
  return (
    <svg viewBox="0 0 16 16" width="14" height="14" aria-hidden="true" focusable="false">
      <path d="M4.5 2.8v10.4a.6.6 0 0 0 .9.5l8.2-5.2a.6.6 0 0 0 0-1L5.4 2.3a.6.6 0 0 0-.9.5z" fill="currentColor" />
    </svg>
  );
}

export function PauseGlyph() {
  return (
    <svg viewBox="0 0 16 16" width="14" height="14" aria-hidden="true" focusable="false">
      <rect x="3.5" y="2.5" width="3.2" height="11" rx="1" fill="currentColor" />
      <rect x="9.3" y="2.5" width="3.2" height="11" rx="1" fill="currentColor" />
    </svg>
  );
}

export function CheckGlyph() {
  return (
    <svg viewBox="0 0 16 16" width="14" height="14" aria-hidden="true" focusable="false">
      <path d="m3.5 8.5 3 3 6-7" stroke="currentColor" strokeWidth="2" fill="none" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export function ChevronGlyph() {
  return (
    <svg viewBox="0 0 16 16" width="16" height="16" aria-hidden="true" focusable="false">
      <path d="m4 6 4 4 4-4" stroke="currentColor" strokeWidth="1.8" fill="none" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

/** A lock, for a lead somebody else has (the same drawing as the lead list in the app uses a padlock for). */
export function LockGlyph() {
  return (
    <svg viewBox="0 0 16 16" width="14" height="14" aria-hidden="true" focusable="false">
      <path d="M5 7V5a3 3 0 0 1 6 0v2" stroke="currentColor" strokeWidth="1.8" fill="none" strokeLinecap="round" />
      <rect x="3" y="7" width="10" height="7" rx="2" fill="currentColor" />
    </svg>
  );
}

/** A small lightning bolt, for points on offer. */
export function BoltGlyph() {
  return (
    <svg viewBox="0 0 16 16" width="14" height="14" aria-hidden="true" focusable="false">
      <path d="M9.2 1 3 9h4l-1 6 6.4-8.2H8.3z" fill="currentColor" />
    </svg>
  );
}
