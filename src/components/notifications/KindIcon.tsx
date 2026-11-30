import type { NotificationKind } from "@/server/repositories/contracts/notification";

const LOOK: Record<NotificationKind, { color: string; path: React.ReactNode }> = {
  open: { color: "blue", path: <><path d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12z" /><circle cx="12" cy="12" r="2.8" /></> },
  click: { color: "teal", path: <path d="M8 3.5v13l3.2-3 2.3 5 2.2-1-2.3-4.9H17z" /> },
  follow_up: { color: "orange", path: <><circle cx="12" cy="12" r="8.5" /><path d="M12 7.5V12l3 2" /></> },
  lead: { color: "green", path: <><rect x="3.5" y="5.5" width="17" height="13" rx="2.5" /><path d="M4 7l8 6 8-6" /></> },
  team: { color: "purple", path: <><circle cx="9" cy="9" r="3" /><path d="M3.5 19c.6-3 2.9-4.5 5.5-4.5s4.9 1.5 5.5 4.5M16 6.5a3 3 0 0 1 0 5.6M17.5 14.6c1.8.5 3 1.9 3.3 4.4" /></> },
  share: { color: "pink", path: <><circle cx="6.5" cy="12" r="2.3" /><circle cx="17" cy="6.5" r="2.3" /><circle cx="17" cy="17.5" r="2.3" /><path d="M8.6 10.9l6.3-3.2M8.6 13.1l6.3 3.2" /></> },
  system: { color: "grey", path: <><circle cx="12" cy="12" r="8.5" /><path d="M12 11v5M12 8v.2" /></> },
};

/** A small round picture for each kind of notice. */
export function KindIcon({ kind }: { kind: NotificationKind }) {
  const look = LOOK[kind] ?? LOOK.system;
  return (
    <span className={`nt-icon nt-${look.color}`} aria-hidden="true">
      <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
        {look.path}
      </svg>
    </span>
  );
}
