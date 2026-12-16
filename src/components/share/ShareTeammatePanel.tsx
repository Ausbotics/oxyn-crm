"use client";

import { Select } from "@/components/Select";
import { useOptimistic, useState, useTransition } from "react";
import { shareWithTeammate } from "@/app/share-actions";
import type { ShareState } from "@/server/services/share.service";
import type { ShareOps } from "./share-ops";

export function ShareTeammatePanel({ ops, state }: { ops: ShareOps; state: ShareState }) {
  const { kind, targetId, busy, setBusy, setError } = ops;
  const [mate, setMate] = useState("");
  const [message, setMessage] = useState("");
  const [sentLine, setSentLine] = useState<string | null>(null);
  const [shownSent, showSent] = useOptimistic<string | null, string | null>(sentLine, (_before, next) => next);
  const [, start] = useTransition();

  const send = () => {
    if (!mate) return;
    const sendTo = mate;
    const sendMessage = message;
    const first = state.mates.find((m) => m.id === mate)?.name.split(" ")[0] ?? "They";
    setBusy("mate");
    setError(null);
    start(async () => {
      showSent(`Sent. ${first} will see it under Shared with me.`);
      setMate("");
      setMessage("");
      try {
        const r = await shareWithTeammate(kind, targetId, sendTo, sendMessage);
        if (!r.ok) {
          setError(r.message);
          setMate(sendTo);
          setMessage(sendMessage);
        } else {
          setSentLine(`Sent. ${r.name.split(" ")[0]} will see it under Shared with me.`);
        }
      } catch {
        setError("Couldn't send that just now. Please try again.");
        setMate(sendTo);
        setMessage(sendMessage);
      } finally {
        setBusy(null);
      }
    });
  };

  return (
    <section className="shm-sec" data-tour="share-mate">
      <h3>Share with a teammate</h3>
      {state.mates.length === 0 ? (
        <p className="share-note">Nobody else is on your team yet.</p>
      ) : (
        <>
          <Select
            className="shm-wide"
            aria-label="Teammate"
            value={mate}
            onChange={setMate}
            placeholder="Pick a teammate…"
            searchPlaceholder="Find a teammate…"
            options={state.mates.map((m) => ({ value: m.id, label: m.name }))}
          />
          <input className="input shm-wide" value={message} maxLength={500} onChange={(e) => setMessage(e.target.value)} placeholder="Add a short message (optional)" aria-label="Message" />
          <button type="button" className="btn btn-sm btn-primary" disabled={!mate || busy !== null} onClick={send}>
            {busy === "mate" ? "Sending…" : "Send to teammate"}
          </button>
        </>
      )}
      {shownSent && (
        <p className="share-note" role="status">
          {shownSent}
        </p>
      )}
    </section>
  );
}
