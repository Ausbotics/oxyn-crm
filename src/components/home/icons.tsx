/* Small flat drawings for the Home page. Flat colour only: no gradients, no glows. */

export function Flame({ size = 24, color = "#fff", inner = "#ffd2a6" }: { size?: number; color?: string; inner?: string | null }) {
  return (
    <svg width={size} height={(size * 34) / 30} viewBox="0 0 30 34" aria-hidden="true" style={{ flex: "none" }}>
      <path d="M15 2c2 6 11 10 11 19a11 11 0 0 1-22 0c0-5 3-8 5-10 0 3 1 5 3 6 0-6 1-11 3-15z" fill={color} />
      {inner && <path d="M15 33a6 6 0 0 1-6-6c0-3 2-5 4-6 0 2 1 3 2 3 0-2 1-4 2-5 2 2 4 4 4 8a6 6 0 0 1-6 6z" fill={inner} />}
    </svg>
  );
}

export function Bolt({ size = 20 }: { size?: number }) {
  return (
    <svg width={size} height={(size * 22) / 18} viewBox="0 0 18 22" aria-hidden="true" style={{ flex: "none" }}>
      <path d="M11 1 2 13h6l-2 8 10-13h-6z" fill="var(--a-yellow)" />
    </svg>
  );
}

export function CheckDot({ size = 20 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 20 20" aria-hidden="true" style={{ flex: "none" }}>
      <circle cx="10" cy="10" r="9" fill="var(--a-blue)" />
      <path d="M5 10.5 8.5 14 15 7" fill="none" stroke="#fff" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

/** A small tick for a finished day. */
export function Tick({ size = 14 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 14 14" aria-hidden="true">
      <path d="M2.5 7.5 5.5 10.5 11.5 3.5" fill="none" stroke="#fff" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export function Plane({ size = 24 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true">
      <path d="M21 3 3 10.2l7.3 3.5L13.8 21z" fill="#fff" />
      <path d="m10.3 13.7 10.2-10" stroke="rgba(255,255,255,.55)" strokeWidth="1.6" strokeLinecap="round" />
    </svg>
  );
}

export function Clock({ size = 24 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true">
      <circle cx="12" cy="12" r="10" fill="#fff" />
      <path d="M12 6.5V12l3.6 2.2" fill="none" stroke="var(--a-fill)" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

/** A person: a lead from the lead list. */
export function Person({ size = 24 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true">
      <circle cx="12" cy="8" r="4.2" fill="#fff" />
      <path d="M3.8 21a8.2 8.2 0 0 1 16.4 0z" fill="#fff" />
    </svg>
  );
}

/** A pencil: an email written down but not sent yet. */
export function Pencil({ size = 24 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true">
      <path d="M15.6 3.6a2 2 0 0 1 2.8 0l2 2a2 2 0 0 1 0 2.8L9 19.8 3.5 21l1.2-5.5z" fill="#fff" />
    </svg>
  );
}

export function Star({ size = 36 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 40 40" aria-hidden="true">
      <path d="M20 4l4.6 9.4 10.4 1.5-7.5 7.3 1.8 10.3L20 27.6l-9.3 4.9 1.8-10.3L5 14.9l10.4-1.5z" fill="#fff" />
    </svg>
  );
}

export function Lock({ size = 28 }: { size?: number }) {
  return (
    <svg width={size} height={(size * 34) / 30} viewBox="0 0 30 34" aria-hidden="true">
      <rect x="3" y="14" width="24" height="18" rx="4" fill="var(--a-grey-ink)" opacity=".55" />
      <path d="M8 14V10a7 7 0 0 1 14 0v4" fill="none" stroke="var(--a-grey-ink)" strokeWidth="4" opacity=".55" />
    </svg>
  );
}

/** A small flat chest. Brown when waiting, gold when it has been earned. */
export function Chest({ done = false, size = 26 }: { done?: boolean; size?: number }) {
  return (
    <svg width={size} height={(size * 24) / 26} viewBox="0 0 26 24" aria-hidden="true" style={{ flex: "none" }}>
      <rect x="1" y="7" width="24" height="16" rx="3" fill={done ? "#e8b100" : "#b07a2a"} />
      <rect x="1" y="7" width="24" height="6" rx="3" fill={done ? "#ffd84d" : "#d39a3f"} />
      <rect x="11" y="11" width="4" height="6" rx="1" fill="#6b4a12" />
    </svg>
  );
}

/** The bigger chest in the blue block. */
export function TreasureChest({ size = 72 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 72 72" aria-hidden="true" style={{ flex: "none" }}>
      <rect x="8" y="26" width="56" height="36" rx="6" fill="#f5c000" />
      <rect x="8" y="26" width="56" height="12" rx="6" fill="#ffd84d" />
      <rect x="8" y="36" width="56" height="4" fill="#c79600" />
      <rect x="31" y="32" width="10" height="14" rx="3" fill="#8a5a00" />
      <path d="M14 26c0-9 8-14 22-14s22 5 22 14" fill="#ffd84d" />
    </svg>
  );
}

export function Trophy({ size = 46, fill = "var(--a-gold)", light = "var(--a-gold-light)" }: { size?: number; fill?: string; light?: string }) {
  return (
    <svg width={size} height={(size * 52) / 46} viewBox="0 0 46 52" aria-hidden="true" style={{ flex: "none" }}>
      <path d="M4 6h38v20c0 13-10 21-19 24C14 47 4 39 4 26z" fill={fill} />
      <path d="M10 11h26v14c0 9-7 15-13 17-6-2-13-8-13-17z" fill={light} />
    </svg>
  );
}
