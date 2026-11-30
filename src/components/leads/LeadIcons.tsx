export function LockIcon() {
  return (
    <svg viewBox="0 0 30 34" width="16" height="18" aria-hidden="true">
      <rect x="3" y="14" width="24" height="18" rx="4" fill="currentColor" />
      <path d="M8 14V10a7 7 0 0 1 14 0v4" fill="none" stroke="currentColor" strokeWidth="4" />
    </svg>
  );
}

export function Bolt() {
  return (
    <svg width="13" height="16" viewBox="0 0 18 22" aria-hidden="true">
      <path d="M11 1 2 13h6l-2 8 10-13h-6z" fill="var(--a-yellow)" />
    </svg>
  );
}

export function Check() {
  return (
    <svg width="10" height="10" viewBox="0 0 14 14" aria-hidden="true">
      <path d="M2.5 7.5 5.5 10.5 11.5 3.5" fill="none" stroke="#fff" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export function Chest({ done }: { done: boolean }) {
  return (
    <svg width="30" height="28" viewBox="0 0 26 24" aria-label={done ? "Goal reached" : "Goal not reached yet"} role="img">
      <rect x="1" y="7" width="24" height="16" rx="3" fill={done ? "var(--a-gold)" : "var(--a-silver)"} />
      <rect x="1" y="7" width="24" height="6" rx="3" fill={done ? "var(--a-gold-light)" : "var(--a-silver-light)"} />
      <rect x="11" y="11" width="4" height="6" rx="1" fill="#6b4a12" />
    </svg>
  );
}
