"use client";

import { useActionState, useEffect, useState } from "react";
import { leadInteractions, logInteraction, type InteractionFormState } from "@/app/lead-actions";
import { FormModal } from "@/components/FormModal";
import { CHANNEL_LABEL, INTERACTION_CHANNELS, MAX_INTERACTION_NOTE, type InteractionRecord } from "@/lib/interactions";

export function LogInteraction({ id, label }: { id: string; label: string }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button type="button" className="rm-item" onClick={() => setOpen(true)}>
        <svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M20 12a8 8 0 0 1-11.6 7.1L4 20l1-3.7A8 8 0 1 1 20 12Z" />
        </svg>
        Log a chat, call or LinkedIn
      </button>
      {open && <Dialog id={id} label={label} onClose={() => setOpen(false)} />}
    </>
  );
}

function newRequestId(): string {
  if (typeof crypto.randomUUID === "function") return crypto.randomUUID();
  const b = crypto.getRandomValues(new Uint8Array(16));
  return Array.from(b, (x) => x.toString(16).padStart(2, "0")).join("");
}

function Dialog({ id, label, onClose }: { id: string; label: string; onClose: () => void }) {
  const [state, action, pending] = useActionState<InteractionFormState, FormData>(logInteraction.bind(null, id), {});
  const [history, setHistory] = useState<InteractionRecord[] | "error" | null>(null);
  const [requestId, setRequestId] = useState(newRequestId);
  useEffect(() => {
    if (state.saved) setRequestId(newRequestId());
  }, [state.saved]);
  useEffect(() => {
    let off = false;
    leadInteractions(id).then(
      (h) => !off && setHistory(h),
      () => !off && setHistory("error"),
    );
    return () => {
      off = true;
    };
  }, [id, state.saved]);
  const today = new Date().toLocaleDateString("en-CA");
  return (
    <FormModal open onClose={onClose} title={`Log a touchpoint with ${label}`} description="Anything besides an email. It counts as an activity (and a point), and keeps the lead from going quiet." action={action} submitLabel="Save" pendingText="Saving…" submitDisabled={pending} error={state.error}>
      <input type="hidden" name="requestId" value={requestId} />
      <div className="field">
        <label htmlFor={`li-ch-${id}`}>What was it</label>
        <select id={`li-ch-${id}`} name="channel" className="input" defaultValue="linkedin">
          {INTERACTION_CHANNELS.map((c) => (
            <option key={c} value={c}>
              {CHANNEL_LABEL[c]}
            </option>
          ))}
        </select>
      </div>
      <div className="field">
        <label htmlFor={`li-note-${id}`}>What happened</label>
        <textarea id={`li-note-${id}`} name="note" className="input" rows={4} maxLength={MAX_INTERACTION_NOTE} required placeholder="Sent a connection request and a short note about the pricing." />
      </div>
      <div className="field">
        <label htmlFor={`li-on-${id}`}>When</label>
        <input id={`li-on-${id}`} name="on" type="date" className="input" max={today} defaultValue={today} />
      </div>
      <div className="field">
        <label htmlFor={`li-re-${id}`}>Remind me to follow up on (optional)</label>
        <input id={`li-re-${id}`} name="remindOn" type="date" className="input" min={today} />
      </div>
      {history === "error" && <p className="small muted">Couldn&apos;t load the earlier touchpoints just now.</p>}
      {Array.isArray(history) && history.length > 0 && (
        <ul className="li-history" aria-label="Earlier touchpoints">
          {history.map((h) => (
            <li key={h.id}>
              <strong>{CHANNEL_LABEL[h.channel]}</strong> · {h.happenedAt.toLocaleDateString("en-GB", { day: "numeric", month: "short" })}
              {h.userName ? ` · ${h.userName}` : ""}
              <span style={{ whiteSpace: "pre-line" }}>{h.note}</span>
              {h.remindAt && (
                <span className="small muted">
                  Follow up {h.remindAt.toLocaleDateString("en-GB", { day: "numeric", month: "short", timeZone: "UTC" })}
                  {h.reminderDone ? " · done" : ""}
                </span>
              )}
            </li>
          ))}
        </ul>
      )}
    </FormModal>
  );
}
