"use client";

import { isRedirectError } from "next/dist/client/components/redirect-error";
import { useEffect, useOptimistic, useRef, useState, type ReactNode } from "react";
import { deleteEmail, markNotSent, markSent } from "@/app/actions";
import { EmailFacts } from "@/components/email/EmailFacts";
import { SendSteps } from "@/components/email/SendSteps";
import { EmailQuietActions } from "@/components/email/EmailQuietActions";
import { ScheduleSend } from "@/components/email/ScheduleSend";
import { EmailPoints } from "@/components/game/EmailPoints";
import { playSound } from "@/lib/client/sounds";
import { SentButton } from "@/components/touch/SentButton";
import { calmNow } from "@/components/touch/store";
import { PageHead, StatusTag } from "@/components/ui";
import type { EmailStatus as Status } from "@/server/repositories/contracts/email";

type Shown = { sentAt: string | null; status: Status };

type Props = {
  emailId: string;
  sentAt: string | null;
  /** When the unsent email is to be sent, if it was scheduled. */
  scheduledTime?: string | null;
  status: Status;
  head: {
    back: { href: string; label: string };
    title: string;
    sub: ReactNode;
  };
  steps: {
    firstName: string;
    worth: string;
  };
  share: ReactNode;
  notes: ReactNode;
  /** The subject and text written in the app, when there is some. */
  text?: ReactNode;
  /** Why it can't be deleted, when a later email follows on from it. */
  deleteBlocked?: string | null;
  followUp?: ReactNode;
  chain?: ReactNode;
  moments?: ReactNode;
  detailsNote?: ReactNode;
  recipientEmail: string;
  sentBy?: string;
  leadName?: string | null;
  pointsOwner?: string;
  forLead: boolean;
  readOnly?: boolean;
  guide?: ReactNode;
};

export function EmailDetail(p: Props) {
  const server: Shown = { sentAt: p.sentAt, status: p.status };
  const [shown, showChange] = useOptimistic(server);
  const [deleting, markDeleting] = useOptimistic(false);
  const [celebrate, setCelebrate] = useState(false);
  const [pressN, setPressN] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [undoError, setUndoError] = useState<string | null>(null);
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const [flipped, setFlipped] = useState(false);
  const timer = useRef<number | undefined>(undefined);
  useEffect(() => () => window.clearTimeout(timer.current), []);
  const sentNow = Boolean(shown.sentAt);
  const sent = (sentNow && !celebrate) || Boolean(p.readOnly);
  const fade = flipped ? " tt-enter" : "";

  function pressSent() {
    setError(null);
    setCelebrate(true);
    setFlipped(true);
    setPressN((n) => n + 1);
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => setCelebrate(false), calmNow() ? 700 : 1300);
  }

  async function sendNow() {
    showChange({
      sentAt: shown.sentAt ?? new Date().toISOString(),
      status: shown.status === "draft" ? "sent" : shown.status,
    });
    try {
      await markSent(p.emailId);
      playSound("success");
    } catch (err) {
      if (isRedirectError(err)) throw err;
      window.clearTimeout(timer.current);
      setCelebrate(false);
      setError("Couldn't save just now. Nothing was lost, so please try again.");
    }
  }

  async function notSentNow() {
    setUndoError(null);
    setFlipped(true);
    showChange({ sentAt: null, status: "draft" });
    try {
      await markNotSent(p.emailId);
    } catch (err) {
      if (isRedirectError(err)) throw err;
      setUndoError("Couldn't save just now. Nothing was lost, so please try again.");
    }
  }

  async function deleteNow() {
    setDeleteError(null);
    markDeleting(true);
    try {
      const problem = await deleteEmail(p.emailId);
      if (problem) setDeleteError(problem);
    } catch (err) {
      if (isRedirectError(err)) throw err;
      setDeleteError("Couldn't delete just now. Nothing was lost, so please try again.");
    }
  }

  return (
    <>
      <div data-tour="email-head">
        <PageHead back={p.head.back} title={p.head.title} tag={<StatusTag status={shown.status} />} sub={p.head.sub}>
          {p.guide}
        </PageHead>
      </div>
      {p.moments}

      <div aria-busy={deleting || undefined} style={deleting ? { opacity: 0.4, pointerEvents: "none" } : undefined}>
        {deleting && (
          <p className="small muted" role="status">
            Deleting…
          </p>
        )}

        <div className="email-grid">
          <div className="stack">
            {!sent ? (
              <SendSteps
                firstName={p.steps.firstName}
                worth={p.steps.worth}
                sendForm={
                  <div className="tt-send-row">
                    <form action={sendNow} className="actions tt-send-form">
                      <SentButton done={celebrate} n={pressN} onPress={pressSent} />
                      {error && (
                        <p className="tt-error" role="alert">
                          {error}
                        </p>
                      )}
                    </form>
                    {!celebrate && <ScheduleSend emailId={p.emailId} scheduledTime={p.scheduledTime ?? null} />}
                  </div>
                }
              />
            ) : (
              p.followUp && <div className={fade.trim() || undefined}>{p.followUp}</div>
            )}

            <div data-tour="email-stats">
              <EmailPoints status={shown.status} forLead={p.forLead} owner={p.pointsOwner} />
            </div>

            {p.text}
            {p.chain}
            {p.notes}
          </div>

          <aside className="email-side">
            <EmailFacts sentAt={shown.sentAt} recipientEmail={p.recipientEmail} forLead={p.forLead} leadName={p.leadName} sentBy={p.sentBy} note={p.detailsNote} />

            {p.share}

            {!p.readOnly && <EmailQuietActions sent={sent} onNotSent={notSentNow} onDelete={deleteNow} undoError={undoError} deleteError={deleteError} deleteBlocked={p.deleteBlocked} />}
          </aside>
        </div>
      </div>
    </>
  );
}
