"use client";

import Link from "next/link";
import { createContext, useContext, useOptimistic, useState, type ReactNode } from "react";
import { markAllNoticesRead } from "@/app/notification-actions";
import { SubmitButton } from "@/components/SubmitButton";

type Notices = {
  /** Unread count, including changes that are still being saved. */
  count: number;
  /** True while a "mark all as read" is being saved. */
  allRead: boolean;
  /** One unread notice was just read or deleted. */
  dropOne: () => void;
  /** Everything was just marked read. Must be called inside a transition. */
  markAll: () => void;
};

const NoticesContext = createContext<Notices | null>(null);

/** Shares the unread count and "mark all" state between the page header, the chips and the rows. */
export function NoticesProvider({ unread, children }: { unread: number; children: ReactNode }) {
  const [count, countChange] = useOptimistic(unread, (c: number, op: "one" | "all") => (op === "all" ? 0 : Math.max(0, c - 1)));
  const [allRead, markAllShown] = useOptimistic(false, (_before: boolean, next: true) => next);
  const value: Notices = {
    count,
    allRead,
    dropOne: () => countChange("one"),
    markAll: () => {
      countChange("all");
      markAllShown(true);
    },
  };
  return <NoticesContext.Provider value={value}>{children}</NoticesContext.Provider>;
}

export function useNotices(): Notices {
  const v = useContext(NoticesContext);
  if (!v) throw new Error("useNotices must be used inside NoticesProvider");
  return v;
}

/** The "Mark all as read" button. It goes away at once, and comes back with an error if the server says no. */
export function MarkAllButton() {
  const { count, markAll } = useNotices();
  const [error, setError] = useState("");
  return (
    <>
      {count > 0 && (
        <form
          action={async () => {
            setError("");
            markAll();
            try {
              await markAllNoticesRead();
            } catch {
              setError("Couldn't mark them all as read. Try again.");
            }
          }}
          data-tour="notes-markall"
        >
          <SubmitButton className="btn" pendingText="Marking…">Mark all as read</SubmitButton>
        </form>
      )}
      {error && (
        <p role="alert" className="small" style={{ margin: 0, color: "var(--red-ink)" }}>
          {error}
        </p>
      )}
    </>
  );
}

/** The "Unread" filter chip, with the live count. Same markup as the other chips. */
export function UnreadChip({ to, on }: { to: string; on: boolean }) {
  const { count } = useNotices();
  return (
    <Link href={to} className="nt-chip" aria-current={on ? "page" : undefined}>
      Unread{count ? <span className="nt-chip-n">{count}</span> : null}
    </Link>
  );
}
