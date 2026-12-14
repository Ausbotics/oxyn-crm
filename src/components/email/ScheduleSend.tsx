"use client";

import { useEffect, useId, useMemo, useRef, useState, useTransition } from "react";
import { scheduleEmail } from "@/app/actions";
import { When } from "@/components/When";
import { TimeSelect } from "./TimeSelect";
import "./schedule.css";

const DAY = 86_400_000;
/** The time list's step, in minutes. */
const MINUTE_STEP = 30;
const WEEKDAYS = ["Mo", "Tu", "We", "Th", "Fr", "Sa", "Su"];

const startOfDay = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate());
const sameDay = (a: Date, b: Date) => a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate();

/** The days shown for a month: Monday-first weeks, padded with the days around it. */
function monthGrid(month: Date): Date[] {
  const first = new Date(month.getFullYear(), month.getMonth(), 1);
  const lead = (first.getDay() + 6) % 7;
  const start = new Date(first.getFullYear(), first.getMonth(), 1 - lead);
  const daysIn = new Date(month.getFullYear(), month.getMonth() + 1, 0).getDate();
  const cells = Math.ceil((lead + daysIn) / 7) * 7;
  return Array.from({ length: cells }, (_, i) => new Date(start.getFullYear(), start.getMonth(), start.getDate() + i));
}

/** The next time on the minute grid, at least `ahead` minutes from now. */
function roundedFromNow(ahead: number): Date {
  const d = new Date(Date.now() + ahead * 60_000);
  d.setSeconds(0, 0);
  d.setMinutes(Math.ceil(d.getMinutes() / MINUTE_STEP) * MINUTE_STEP);
  return d;
}

function at(day: Date, hour: number, minute: number): Date {
  return new Date(day.getFullYear(), day.getMonth(), day.getDate(), hour, minute);
}

type Preset = { label: string; when: () => Date };
const PRESETS: Preset[] = [
  { label: "In 1 hour", when: () => roundedFromNow(60) },
  { label: "Tomorrow, 9 AM", when: () => at(new Date(Date.now() + DAY), 9, 0) },
  {
    label: "Monday, 9 AM",
    when: () => {
      const now = new Date();
      const ahead = ((8 - now.getDay()) % 7) || 7;
      return at(new Date(now.getFullYear(), now.getMonth(), now.getDate() + ahead), 9, 0);
    },
  },
];

/**
 * Beside "I've sent it": a button that opens a modal with a calendar and time to pick when an unsent email goes out,
 * or to change or clear that time. The follow-up reminder is only set once the email is marked sent.
 */
export function ScheduleSend({ emailId, scheduledTime }: { emailId: string; scheduledTime: string | null }) {
  const [open, setOpen] = useState(false);
  const [month, setMonth] = useState(() => startOfDay(new Date()));
  const [day, setDay] = useState<Date>(() => startOfDay(new Date()));
  /** Minutes since midnight. */
  const [time, setTime] = useState(9 * 60);
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const dialog = useRef<HTMLDialogElement>(null);
  const pressedOnBackdrop = useRef(false);
  const titleId = useId();

  function pick(d: Date) {
    setDay(startOfDay(d));
    setMonth(new Date(d.getFullYear(), d.getMonth(), 1));
    setTime(d.getHours() * 60 + d.getMinutes());
  }

  function openModal() {
    setError(null);
    pick(scheduledTime ? new Date(scheduledTime) : roundedFromNow(60));
    setOpen(true);
  }

  useEffect(() => {
    const d = dialog.current;
    if (!d) return;
    if (open && !d.open) d.showModal();
    if (!open && d.open) d.close();
  }, [open]);

  const chosen = at(day, Math.floor(time / 60), time % 60);
  const future = chosen.getTime() > Date.now();
  const today = startOfDay(new Date());
  const cells = useMemo(() => monthGrid(month), [month]);
  const thisMonth = month.getFullYear() === today.getFullYear() && month.getMonth() === today.getMonth();
  const monthLabel = month.toLocaleDateString(undefined, { month: "long", year: "numeric" });
  const summary = chosen.toLocaleString(undefined, { weekday: "short", day: "numeric", month: "short", hour: "numeric", minute: "2-digit" });
  // On today, only times later than now can be picked.
  const now = new Date();
  const earliest = sameDay(day, today) ? now.getHours() * 60 + now.getMinutes() + 1 : null;

  function save(when: Date | null) {
    setError(null);
    if (when && when.getTime() <= Date.now()) return setError("Pick a time later than now.");
    start(async () => {
      try {
        const problem = await scheduleEmail(emailId, when ? when.toISOString() : null);
        if (problem) setError(problem);
        else setOpen(false);
      } catch {
        setError("Couldn't save just now. Nothing was lost, so please try again.");
      }
    });
  }

  return (
    <div className="sch">
      <button type="button" className="a-btn a-btn-lg a-btn-ghost sch-trigger" aria-haspopup="dialog" onClick={openModal} disabled={pending}>
        <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true" focusable="false">
          <rect x="3.5" y="5" width="17" height="15.5" rx="3" fill="none" stroke="currentColor" strokeWidth="1.8" />
          <path d="M3.5 10h17M8 3v4M16 3v4" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
          <path d="M12 13.2v2.6l1.8 1.1" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
        {scheduledTime ? "Reschedule" : "Schedule"}
      </button>

      {scheduledTime && (
        <p className="sch-note">
          <span className="sch-dot" aria-hidden="true" />
          Scheduled for <When at={scheduledTime} />
          <button type="button" className="link-btn sch-clear" onClick={() => save(null)} disabled={pending}>
            Clear
          </button>
        </p>
      )}

      <dialog
        ref={dialog}
        className="modal sch-modal"
        aria-labelledby={titleId}
        onClose={() => setOpen(false)}
        onPointerDown={(e) => {
          pressedOnBackdrop.current = e.target === dialog.current;
        }}
        onClick={(e) => {
          if (e.target === dialog.current && pressedOnBackdrop.current) setOpen(false);
          pressedOnBackdrop.current = false;
        }}
      >
        {open && (
          <div className="modal-form">
            <header className="modal-head">
              <div className="modal-titles">
                <h2 id={titleId}>{scheduledTime ? "Reschedule this email" : "Schedule this email"}</h2>
                <p className="modal-desc">Pick when it goes out. The follow-up reminder starts once it&apos;s marked sent.</p>
              </div>
              <button type="button" className="btn btn-quiet modal-x" aria-label="Close" onClick={() => setOpen(false)}>
                <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
                  <path d="M6 6l12 12M18 6L6 18" />
                </svg>
              </button>
            </header>
            <div className="modal-body sch-body">
              <div className="sch-cal">
                <div className="sch-cal-head">
                  <button
                    type="button"
                    className="sch-nav"
                    aria-label="Previous month"
                    disabled={thisMonth}
                    onClick={() => setMonth(new Date(month.getFullYear(), month.getMonth() - 1, 1))}
                  >
                    ‹
                  </button>
                  <span className="sch-month" aria-live="polite">
                    {monthLabel}
                  </span>
                  <button type="button" className="sch-nav" aria-label="Next month" onClick={() => setMonth(new Date(month.getFullYear(), month.getMonth() + 1, 1))}>
                    ›
                  </button>
                </div>
                <div className="sch-grid">
                  {WEEKDAYS.map((w) => (
                    <span key={w} className="sch-wd" aria-hidden="true">
                      {w}
                    </span>
                  ))}
                  {cells.map((d) => {
                    const past = d < today;
                    const outside = d.getMonth() !== month.getMonth();
                    const selected = sameDay(d, day);
                    return (
                      <button
                        key={d.toISOString()}
                        type="button"
                        className="sch-day"
                        data-outside={outside || undefined}
                        data-today={sameDay(d, today) || undefined}
                        aria-pressed={selected}
                        aria-label={d.toLocaleDateString(undefined, { weekday: "long", day: "numeric", month: "long", year: "numeric" })}
                        disabled={past}
                        onClick={() => {
                          setDay(d);
                          if (outside) setMonth(new Date(d.getFullYear(), d.getMonth(), 1));
                        }}
                      >
                        {d.getDate()}
                      </button>
                    );
                  })}
                </div>
              </div>
              <div className="sch-side">
                <div className="sch-presets" role="group" aria-label="Quick picks">
                  {PRESETS.map((p) => (
                    <button key={p.label} type="button" className="sch-chip" onClick={() => pick(p.when())}>
                      {p.label}
                    </button>
                  ))}
                </div>
                <div className="sch-time">
                  <span className="sch-time-label">Time</span>
                  <TimeSelect value={time} onChange={setTime} min={earliest} step={MINUTE_STEP} />
                </div>
                <div className="sch-summary">
                  <span className="sch-summary-label">Sends</span>
                  <span className={future ? "sch-summary-val" : "sch-summary-val sch-bad"}>{future ? summary : "Pick a time later than now"}</span>
                </div>
              </div>
            </div>
            <footer className="modal-foot">
              {error ? (
                <p className="modal-error" role="alert">
                  {error}
                </p>
              ) : (
                <p className="modal-note">Times are in your time zone.</p>
              )}
              <button type="button" className="a-btn a-btn-ghost" onClick={() => setOpen(false)} disabled={pending}>
                Cancel
              </button>
              <button type="button" className="a-btn" onClick={() => save(chosen)} disabled={pending || !future} aria-busy={pending || undefined}>
                {pending ? "Saving…" : scheduledTime ? "Reschedule" : "Schedule"}
              </button>
            </footer>
          </div>
        )}
      </dialog>

      {error && !open && (
        <p className="tt-error" role="alert">
          {error}
        </p>
      )}
    </div>
  );
}
