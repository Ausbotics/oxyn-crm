"use client";

import { useState, useTransition } from "react";
import { shareWithTeammate } from "@/app/share-actions";
import type { ShareState } from "@/server/services/share.service";
import type { ShareOps } from "./share-ops";

/** The "Share with a teammate" part. */
export function ShareTeammatePanel({ ops, state }: { ops: ShareOps; state: ShareState }) {
  const { kind, targetId, busy, setBusy, setError, setNote } = ops;
  const [mate, setMate] = useState("");
  const [message, setMessage] = useState("");
  const [, start] = useTransition();

  const send = () => {
    if (!mate) return;
    setBusy("mate");
    setError(null);
    setNote(null);
    start(async () => {
      const r = await shareWithTeammate(kind, targetId, mate, message);
      if (!r.ok) setError(r.message);
      else {
        setNote(`Sent. ${r.name.split(" ")[0]} will see it under Shared with me.`);
        setMate("");
        setMessage("");
      }
      setBusy(null);
    });
  };

  return (
    <section className="shm-sec" data-tour="share-mate">
      <h3>Share with a teammate</h3>
      {state.mates.length === 0 ? (
        <p className="share-note">Nobody else is on your team yet.</p>
      ) : (
        <>
          <select className="input shm-select shm-wide" value={mate} onChange={(e) => setMate(e.target.value)} aria-label="Teammate">
            <option value="">Pick a teammate…</option>
            {state.mates.map((m) => (
              <option key={m.id} value={m.id}>
                {m.name}
              </option>
            ))}
          </select>
          <input className="input shm-wide" value={message} maxLength={500} onChange={(e) => setMessage(e.target.value)} placeholder="Add a short message (optional)" aria-label="Message" />
          <button type="button" className="btn btn-sm btn-primary" disabled={!mate || busy !== null} onClick={send}>
            {busy === "mate" ? "Sending…" : "Send to teammate"}
          </button>
        </>
      )}
    </section>
  );
}
