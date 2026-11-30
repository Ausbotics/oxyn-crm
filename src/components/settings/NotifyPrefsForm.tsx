"use client";

import { useState, useTransition } from "react";
import { saveNotifyPrefs } from "@/app/settings-actions";

const ROWS = [
  { key: "followUps", title: "Follow-up reminders", sub: "When it's time to follow up with someone." },
  { key: "leads", title: "Leads", sub: "News about the shared lead list." },
  { key: "team", title: "Team news", sub: "People joining, role changes and similar." },
  { key: "shares", title: "Shared with me", sub: "When a teammate shares an email with you." },
  { key: "sounds", title: "Play a soft sound", sub: "A gentle chime when a new notification arrives." },
] as const;

type Key = (typeof ROWS)[number]["key"];

/** Switches save as soon as you flip them. */
export function NotifyPrefsForm({ initial }: { initial: Record<Key, boolean> }) {
  const [prefs, setPrefs] = useState(initial);
  const [saved, setSaved] = useState(false);
  const [pending, start] = useTransition();

  const flip = (key: Key) => {
    const next = { ...prefs, [key]: !prefs[key] };
    setPrefs(next);
    setSaved(false);
    start(async () => {
      await saveNotifyPrefs(next);
      setSaved(true);
    });
  };

  return (
    <section className="card">
      <div className="card-head">
        <h2>What should we tell you about?</h2>
        <span className="small faint" role="status" aria-live="polite">{pending ? "Saving…" : saved ? "Saved" : ""}</span>
      </div>
      <ul className="sw-list">
        {ROWS.map((r) => (
          <li key={r.key} className="sw-row">
            <label htmlFor={`sw-${r.key}`}>
              <span className="sw-title">{r.title}</span>
              <span className="sw-sub">{r.sub}</span>
            </label>
            <input id={`sw-${r.key}`} type="checkbox" role="switch" className="sw" checked={prefs[r.key]} onChange={() => flip(r.key)} />
          </li>
        ))}
      </ul>
    </section>
  );
}
