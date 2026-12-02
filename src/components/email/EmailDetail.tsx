"use client";

import { isRedirectError } from "next/dist/client/components/redirect-error";
import { useEffect, useOptimistic, useRef, useState, type ReactNode } from "react";
import { deleteEmail, markNotSent, markSent } from "@/app/actions";
import { ConfirmButton } from "@/components/ConfirmButton";
import { SendSteps } from "@/components/email/SendSteps";
import { EmailPoints } from "@/components/game/EmailPoints";
import { SubmitButton } from "@/components/SubmitButton";
import { playSound } from "@/lib/client/sounds";
import { SentButton } from "@/components/touch/SentButton";
import { calmNow } from "@/components/touch/store";
import { When } from "@/components/When";
import { PageHead, StatusTag } from "@/components/ui";
import type { EmailStatus as Status } from "@/server/repositories/contracts/email";

type Shown = { sentAt: string | null; status: Status };

type Props = {
  emailId: string;
  /** From the server: when it was sent (ISO text), or null if not yet. */
  sentAt: string | null;
  status: Status;
  head: {
    back: { href: string; label: string };
    title: string;
    sub: ReactNode;
  };
  /** The "how to send" steps. Only shown until the email is sent. */
  steps: {
    firstName: string;
    worth: string;
  };
  share: ReactNode;
  notes: ReactNode;
  /** The follow-up card (sender only, once sent). */
  followUp?: ReactNode;
  /** The numbered chain of follow-up emails, when there is more than one. */
  chain?: ReactNode;
  /** Little one-time moments shown under the page head (lead claimed, follow-up started). */
  moments?: ReactNode;
  /** A quiet line under the details, e.g. which time zone the times are in. */
  detailsNote?: ReactNode;
  recipientEmail: string;
  /** Set when an admin is looking at someone else's email. */
  sentBy?: string;
  /** Who the lead is (company or name), when it was written for a lead from the lead list. */
  leadName?: string | null;
  /** First name of whose points these are, when not the viewer's own. */
  pointsOwner?: string;
  /** Written for a lead from the lead list (worth the lead points once sent). */
  forLead: boolean;
  /** Look only (an email a teammate shared with this person): no send, undo or delete buttons. */
  readOnly?: boolean;
  /** The Guide button, first in the page header's actions. */
  guide?: ReactNode;
};

/**
 * The single-email page's interactive part. The three buttons (I've sent it, Mark as not
 * sent, Delete) change the screen at once, then the server saves and the real values
 * replace these if anything differs.
 */
export function EmailDetail(p: Props) {
  const server: Shown = { sentAt: p.sentAt, status: p.status };
  const [shown, showChange] = useOptimistic(server);
  const [deleting, markDeleting] = useOptimistic(false);
  // "I've sent it" plays its moment (squash, check, green, +1) the instant it is pressed. The steps stay on screen
  // until it has finished, then the page switches to the sent view. If saving fails, the button goes back.
  const [celebrate, setCelebrate] = useState(false);
  const [pressN, setPressN] = useState(0);
  const [error, setError] = useState<string | null>(null);
  // Errors for "Mark as not sent" show under that button, since the send form is hidden while the email counts as sent.
  const [undoError, setUndoError] = useState<string | null>(null);
  // Errors for Delete show under the Delete button.
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const [flipped, setFlipped] = useState(false);
  const timer = useRef<number | undefined>(undefined);
  useEffect(() => () => window.clearTimeout(timer.current), []);
  const sentNow = Boolean(shown.sentAt);
  // Read-only viewers never see the "how to send" steps.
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

  // Shows "not sent" at once. If saving fails, the page goes back to sent (the optimistic value is dropped) and says why.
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

  // Dims the page while deleting. If it fails, the dimming lifts by itself (the optimistic value is dropped) and says why.
  async function deleteNow() {
    setDeleteError(null);
    markDeleting(true);
    try {
      await deleteEmail(p.emailId);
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
                  <form action={sendNow} className="actions tt-send-form">
                    <SentButton done={celebrate} n={pressN} onPress={pressSent} />
                    {error && (
                      <p className="tt-error" role="alert">
                        {error}
                      </p>
                    )}
                  </form>
                }
              />
            ) : (
              p.followUp && <div className={fade.trim() || undefined}>{p.followUp}</div>
            )}

            <div data-tour="email-stats">
              <EmailPoints status={shown.status} forLead={p.forLead} owner={p.pointsOwner} />
            </div>

            {p.chain}
            {p.notes}
          </div>

          <aside className="email-side">
            <section className="card" aria-label="Details" data-tour="email-details">
              <dl className="facts">
                <div className="fact">
                  <dt>Sent</dt>
                  <dd>
                    <When at={shown.sentAt} fallback="Not yet" />
                  </dd>
                </div>
                <div className="fact">
                  <dt>To</dt>
                  <dd className="fact-long" title={p.recipientEmail}>
                    {p.recipientEmail}
                  </dd>
                </div>
                <div className="fact">
                  <dt>Lead</dt>
                  <dd className="fact-long" title={p.leadName ?? undefined}>
                    {p.forLead ? p.leadName || "From the lead list" : "Not from the lead list"}
                  </dd>
                </div>
                {p.sentBy && (
                  <div className="fact">
                    <dt>Sent by</dt>
                    <dd>{p.sentBy}</dd>
                  </div>
                )}
              </dl>
              {p.detailsNote}
            </section>

            {p.share}

            {!p.readOnly && (
              <div className="side-quiet" data-tour="email-quiet">
                {sent && (
                  <form action={notSentNow} className="inline-form" data-tour="email-undo">
                    <SubmitButton className="btn btn-quiet btn-sm" pendingText="Saving…" data-tip="Puts it back to not sent">
                      Mark as not sent
                    </SubmitButton>
                  </form>
                )}
                {undoError && (
                  <p className="tt-error" role="alert">
                    {undoError}
                  </p>
                )}
                <form action={deleteNow} className="inline-form" data-tour="email-delete">
                  <ConfirmButton className="btn btn-quiet btn-sm btn-danger" label="Delete" confirmLabel="Click again to delete" pendingText="Deleting…" tip="Removes this email and its history for good" />
                </form>
                {deleteError && (
                  <p className="tt-error" role="alert">
                    {deleteError}
                  </p>
                )}
              </div>
            )}
          </aside>
        </div>
      </div>
    </>
  );
}
