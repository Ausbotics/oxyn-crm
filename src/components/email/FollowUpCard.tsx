"use client";

import { useEffect, useOptimistic, useRef, useState, useTransition } from "react";
import { isRedirectError } from "next/dist/client/components/redirect-error";
import { Announce } from "@/components/celebrate/parts";
import { clearReplied, doneFollowUp, markReplied, setFollowUp, snoozeFollowUp } from "@/app/actions";
import { TrackButton } from "@/components/TrackEmail";
import { useNow } from "@/components/home/useNow";
import {
  CHOICES,
  SNOOZE_CHOICES,
  dayStartIso,
  dueWords,
  ordinal,
  pickedDayIso,
  type FollowUpPick,
} from "@/lib/follow-up-time";

export type Reminder = { at: string | null; doneAt: string | null };

type Props = {
  emailId: string;
  /** What the "Write follow-up" button opens the "Log an email" pop-up with. */
  pick: FollowUpPick;
  reminder: Reminder;
  /** The next email in the chain already exists. */
  nextId: string | null;
  /** When "they replied" was marked (ISO), or null. */
  repliedAt: string | null;
};

/** The follow-up card on an email's page: the reminder (set, change, snooze, done) and the big "Write follow-up" button. */
export function FollowUpCard({ emailId, pick, reminder, nextId, repliedAt }: Props) {
  const [replied, setReplied] = useOptimistic(repliedAt, (_old, next: string | null) => next);
  const [shown, change] = useOptimistic(reminder, (_old, next: Reminder) => next);
  const [editing, setEditing] = useState(false);
  const [choice, setChoice] = useState<string>("2d");
  const [custom, setCustom] = useState("");
  const [, start] = useTransition();
  const [error, setError] = useState("");
  const now = useNow();
  // Done pops a check and the row slides away; Snooze slides it out to the right. Then the new state slides in.
  const [out, setOut] = useState<"done" | "snooze" | null>(null);
  const [entered, setEntered] = useState(0);
  const calm = useRef(false);
  useEffect(() => {
    calm.current = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  }, []);
  // Plays the slide-out for Done or Snooze. The save runs at the same moment, so the slide never waits for the server.
  const slide = (kind: "done" | "snooze") => {
    if (out) return;
    setOut(kind);
    window.setTimeout(
      () => {
        setOut(null);
        setEntered((n) => n + 1);
      },
      calm.current ? 120 : kind === "done" ? 420 : 300,
    );
  };

  // Shows the new reminder at once, then saves it. If saving fails, the reminder goes back and says why.
  function saveNow(next: Reminder, run: () => Promise<void>) {
    setError("");
    start(async () => {
      change(next);
      try {
        await run();
      } catch (err) {
        if (isRedirectError(err)) throw err;
        setError("Couldn't save that just now. Please try again.");
      }
    });
  }

  const active = shown.at && !shown.doneAt;
  const customIso = pickedDayIso(custom);
  const canSave = choice !== "custom" || !!customIso;

  function save() {
    const at = choice === "custom" ? customIso! : dayStartIso(CHOICES.find((c) => c.key === choice)!.days);
    setEditing(false);
    saveNow({ at, doneAt: null }, () => setFollowUp(emailId, at));
  }

  function snooze(days: number) {
    if (out) return;
    slide("snooze");
    saveNow({ ...shown, at: new Date(Date.now() + days * 86_400_000).toISOString(), doneAt: null }, () => snoozeFollowUp(emailId, days));
  }

  function done() {
    if (out) return;
    slide("done");
    saveNow({ ...shown, doneAt: new Date().toISOString() }, () => doneFollowUp(emailId));
  }

  function reply(on: boolean) {
    setError("");
    start(async () => {
      setReplied(on ? new Date().toISOString() : null);
      if (on) change({ ...shown, doneAt: new Date().toISOString() });
      try {
        await (on ? markReplied(emailId) : clearReplied(emailId));
      } catch (err) {
        if (isRedirectError(err)) throw err;
        setError("Couldn't save that just now. Please try again.");
      }
    });
  }

  const choosing = !replied && (editing || (!shown.at && !nextId));
  const words = active && now ? dueWords(shown.at!, now) : null;

  return (
    <section className="card fu-card" aria-labelledby="fu-heading" data-tour="email-followup">
      <div className="card-head">
        <h2 id="fu-heading">Follow up</h2>
        {active && words && <span className={`fu-due${words.late || words.today ? " fu-due-now" : ""}`}>{words.text}</span>}
      </div>
      <div className="fu-body" data-tour="email-followup-body">
        {replied ? (
          <div className="tt-swap">
            <p className="small muted fu-done">They replied. No more reminders for this chain.</p>
            <div className="fu-actions">
              <button type="button" className="a-btn a-btn-sm a-btn-ghost" onClick={() => reply(false)}>
                Undo
              </button>
            </div>
          </div>
        ) : nextId ? (
          <p className="small muted">
            You wrote the {ordinal(pick.step)} email. You can find it in the chain below.
          </p>
        ) : choosing ? (
          <div className="fu-form">
            <p className="small muted">Remind me to follow up with {pick.name}.</p>
            <div className="fu-choices" role="radiogroup" aria-label="When">
              {CHOICES.map((c) => (
                <label key={c.key} className="fu-choice">
                  <input type="radio" name={`fu-when-${emailId}`} checked={choice === c.key} onChange={() => setChoice(c.key)} />
                  <span>{c.label}</span>
                </label>
              ))}
              <label className="fu-choice">
                <input type="radio" name={`fu-when-${emailId}`} checked={choice === "custom"} onChange={() => setChoice("custom")} />
                <span>Pick a date</span>
              </label>
            </div>
            {choice === "custom" && (
              <input
                type="date"
                className="input fu-date"
                aria-label="Follow-up date"
                value={custom}
                min={new Date().toLocaleDateString("en-CA")}
                onChange={(e) => setCustom(e.target.value)}
              />
            )}
            <div className="fu-actions">
              <button type="button" className="a-btn a-btn-sm" disabled={!canSave} data-tip={canSave ? undefined : "Pick a date first"} onClick={save}>
                Set reminder
              </button>
              {editing && (
                <button type="button" className="a-btn a-btn-sm a-btn-ghost" onClick={() => setEditing(false)}>
                  Cancel
                </button>
              )}
            </div>
          </div>
        ) : (active || out) ? (
          // While the slide-out plays, keep this view on screen even though the reminder has already changed.
          <div className={`tt-swap${out ? ` tt-out-${out}` : entered ? " tt-in" : ""}`} key={entered}>
            <p className="small muted">We&apos;ll remind you to follow up with {pick.name}.</p>
            <div className="fu-actions">
              <button type="button" className="a-btn a-btn-sm a-btn-ghost" onClick={() => setEditing(true)}>
                Change
              </button>
              {SNOOZE_CHOICES.map((s) => (
                <button key={s.days} type="button" className="a-btn a-btn-sm a-btn-ghost" data-tip={`Remind me again in ${s.label}`} onClick={() => snooze(s.days)}>
                  Snooze {s.label}
                </button>
              ))}
              <span className="tt-anchor">
                <button type="button" className="a-btn a-btn-sm a-c-green" data-tip="No follow-up needed. Clears this reminder" onClick={done} disabled={!!out}>
                  Done
                </button>
                {out === "done" && (
                  <span className="tt-badge tt-badge-lg" aria-hidden="true">
                    <svg viewBox="0 0 16 16" width="14" height="14" focusable="false">
                      <path d="M3.5 8.5l3 3 6-6.5" fill="none" stroke="#fff" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" />
                    </svg>
                  </span>
                )}
              </span>
            </div>
            {out && <Announce text={out === "done" ? "Follow-up done" : "Follow-up snoozed"} delay={0} />}
          </div>
        ) : (
          <div className={`tt-swap${entered ? " tt-in" : ""}`} key={`done-${entered}`}>
            <p className="small muted fu-done">Done. No follow-up needed.</p>
            <div className="fu-actions">
              <button type="button" className="a-btn a-btn-sm a-btn-ghost" onClick={() => setEditing(true)}>
                Set a new reminder
              </button>
            </div>
          </div>
        )}

        {error && (
          <p className="tt-error" role="alert">
            {error}
          </p>
        )}

        {!replied && (
          <button type="button" className="a-btn a-btn-sm a-btn-ghost" data-tip="Ends the reminders and moves the lead to Replied" onClick={() => reply(true)}>
            They replied
          </button>
        )}

        {!nextId && !replied && (
          <TrackButton className="a-btn a-btn-lg a-btn-block" followUp={pick} tour="email-followup-write">
            Write follow-up
          </TrackButton>
        )}
      </div>
    </section>
  );
}
