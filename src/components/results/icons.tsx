import type { ReactNode } from "react";

export type IconName = "send" | "clock" | "flag" | "inbox" | "search" | "mail" | "check";

const DRAW: Record<IconName, ReactNode> = {
  send: (
    <>
      <path d="M21 3.2 3.2 10.1l7.1 3.3 3.3 7.1z" />
      <path d="M10.3 13.4 21 3.2" />
    </>
  ),
  clock: (
    <>
      <circle cx="12" cy="12" r="8.6" />
      <path d="M12 7.2V12l3.2 2" />
    </>
  ),
  flag: (
    <>
      <path d="M6 21V3.8" />
      <path d="M6 4.6h11.2l-2.3 3.9 2.3 3.9H6" />
    </>
  ),
  inbox: (
    <>
      <path d="m3.2 13.4 2.5-6.8A2 2 0 0 1 7.6 5.2h8.8a2 2 0 0 1 1.9 1.4l2.5 6.8" />
      <path d="M3.2 13.4V18a2 2 0 0 0 2 2h13.6a2 2 0 0 0 2-2v-4.6h-5.1a3.7 3.7 0 0 1-7.4 0z" />
    </>
  ),
  search: (
    <>
      <circle cx="10.8" cy="10.8" r="6.6" />
      <path d="m20.4 20.4-4.9-4.9" />
    </>
  ),
  mail: (
    <>
      <rect x="3.2" y="5.2" width="17.6" height="13.6" rx="2.2" />
      <path d="m4 7 8 6.2L20 7" />
    </>
  ),
  check: <path d="m5.2 12.6 4.5 4.5 9.1-9.7" />,
};

export function ResultIcon({ name, size, stroke = 1.75 }: { name: IconName; size?: number; stroke?: number }) {
  return (
    <svg
      viewBox="0 0 24 24"
      width={size}
      height={size}
      fill="none"
      stroke="currentColor"
      strokeWidth={stroke}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      focusable="false"
    >
      {DRAW[name]}
    </svg>
  );
}

