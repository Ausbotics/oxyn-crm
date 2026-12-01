"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import { isRedirectError } from "next/dist/client/components/redirect-error";
import { doneFollowUp, snoozeFollowUp } from "@/app/actions";
import { TrackButton } from "@/components/TrackEmail";
import { SNOOZE_CHOICES, dueWords, type DueItem } from "@/lib/follow-up-time";
import { Announce } from "@/components/celebrate/parts";
import { useNow } from "./useNow";

const SHOWN = 5;

type Out = "done" | "snooze";

/**
 * "Follow-ups due": what needs doing today or is overdue. Done pops a small check and the row folds away
 * (its height collapses with a spring); Snooze slides the row out to the right. The save starts at once, so the
 * button feels instant, and if saving fails the row comes back.
 */
export function FollowUpsDue({ items }: { items: DueItem[] }) {
  const [leaving, setLeaving] = useState<Record<string, Out>>({});
  const [gone, setGone] = useState<Set<string>>(new Set());
  const [failed, setFailed] = useState(false);
  const [, start] = useTransition();
  const now = useNow();
  const calm = useRef(false);
  // The pending "fold away" timers, so a failed save can cancel its timer and bring the row back for good.
  const timers = useRef(new Map<string, number>());
  useEffect(() => {
    calm.current = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const pending = timers.current;
    return () => pending.forEach((t) => window.clearTimeout(t));
  }, []);
  // Once the page has caught up, forget the ones that are really gone.
  useEffect(() => {
    setGone((g) => {
      const ids = new Set(items.map((i) => i.id));
      const next = new Set([...g].filter((id) => ids.has(id)));
      return next.size === g.size ? g : next;
    });
  }, [items]);

  const list = items.filter((i) => !gone.has(i.id));
  if (list.length === 0 && !failed) return null;
  const shown = list.slice(0, SHOWN);

  const act = (id: string, kind: Out, run: () => Promise<void>) => {
    setFailed(false);
    setLeaving((l) => ({ ...l, [id]: kind }));
    const wait = calm.current ? 200 : kind === "done" ? 860 : 600;
    timers.current.set(
      id,
      window.setTimeout(() => {
        timers.current.delete(id);
        setGone((g) => new Set(g).add(id));
        setLeaving((l) => {
          const { [id]: _drop, ...rest } = l;
          return rest;
        });
      }, wait),
    );
    start(async () => {
      try {
        await run();
      } catch (err) {
        if (isRedirectError(err)) throw err;
        // Cancel the fold-away timer so the row is not hidden after the failure.
        window.clearTimeout(timers.current.get(id));
        timers.current.delete(id);
        setGone((g) => {
          const n = new Set(g);
          n.delete(id);
          return n;
        });
        setLeaving((l) => {
          const { [id]: _drop, ...rest } = l;
          return rest;
        });
        setFailed(true);
      }
    });
  };

  return (
    <section className="a-card a-card-pad h-side-card fu-due-card" aria-labelledby="fu-due-title" data-tour="home-followups">
      <div className="a-card-head">
        <h3 id="fu-due-title" className="a-title a-title-md">
          Follow-ups due
        </h3>
        <span className="fu-count">{list.length - Object.keys(leaving).length}</span>
      </div>
      <ul className="fu-list">
        {shown.map((i) => {
          const who = i.name || i.email;
          const words = now ? dueWords(i.dueAt, now) : null;
          const out = leaving[i.id];
          return (
            <li key={i.id} className="tt-collapse tt-fu" data-out={out}>
              <div className="tt-collapse-in">
              <div className="fu-item tt-fu-item">
              <div className="fu-item-top">
                <span className="fu-item-main">
                  <span className="fu-item-who" title={i.email}>
                    {who}
                  </span>
                  <span className="fu-item-sub" title={i.subject ?? undefined}>
                    {i.subject || "No subject"}
                  </span>
                </span>
                <span className="fu-item-due">{words ? words.text : " "}</span>
              </div>
              <div className="fu-item-acts">
                <TrackButton
                  className="a-btn a-btn-sm"
                  followUp={{ parentId: i.id, recipient: i.email, step: i.step + 1, name: (i.name || "").split(" ")[0] || i.email, subject: i.subject }}
                >
                  Follow up
                </TrackButton>
                <span className="fu-quiet">
                  Snooze
                  {SNOOZE_CHOICES.map((s) => (
                    <button key={s.days} type="button" className="fu-link" aria-label={`Snooze ${s.label}`} data-tip={`Remind me again in ${s.label}`} onClick={() => act(i.id, "snooze", () => snoozeFollowUp(i.id, s.days))} disabled={!!out}>
                      {s.label}
                    </button>
                  ))}
                </span>
                <button type="button" className="fu-link" data-tip="No follow-up needed. Clears this reminder" onClick={() => act(i.id, "done", () => doneFollowUp(i.id))} disabled={!!out}>
                  Done
                </button>
              </div>
              {out === "done" && (
                <span className="tt-badge tt-badge-lg" aria-hidden="true">
                  <svg viewBox="0 0 16 16" width="14" height="14" focusable="false">
                    <path d="M3.5 8.5l3 3 6-6.5" fill="none" stroke="#fff" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" />
                  </svg>
                </span>
              )}
              {out && <Announce text={out === "done" ? `Follow-up with ${who} done` : `Follow-up with ${who} snoozed`} delay={0} />}
              </div>
              </div>
            </li>
          );
        })}
      </ul>
      {failed && (
        <p className="tt-error" role="alert">
          Couldn&apos;t save that just now. Please try again.
        </p>
      )}
      {list.length > SHOWN && <p className="fu-more">and {list.length - SHOWN} more</p>}
    </section>
  );
}
