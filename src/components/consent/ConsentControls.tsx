"use client";

import { useState } from "react";
import { saveConsent } from "@/lib/client/consent";
import type { Consent } from "@/lib/consent";

/** The same choices as the banner, on the /cookies page, so they can be changed any time. */
export function ConsentControls({ initial }: { initial: Consent | null }) {
  const [prefs, setPrefs] = useState(initial?.preferences ?? false);
  const [analytics, setAnalytics] = useState(initial?.analytics ?? false);
  const [saved, setSaved] = useState(false);

  const save = (p: boolean, a: boolean) => {
    setPrefs(p);
    setAnalytics(a);
    saveConsent({ preferences: p, analytics: a });
    setSaved(true);
  };

  return (
    <div className="consent-panel" data-consent-controls>
      <div className="consent-choices">
        <label className="consent-row">
          <input type="checkbox" checked disabled />
          <span>
            <strong>Needed</strong>
            <small>Keeps you signed in. Always on.</small>
          </span>
        </label>
        <label className="consent-row">
          <input type="checkbox" checked={prefs} onChange={(e) => { setPrefs(e.target.checked); setSaved(false); }} />
          <span>
            <strong>Remembered settings</strong>
            <small>Light or dark, the menu, and which celebrations you have seen.</small>
          </span>
        </label>
        <label className="consent-row">
          <input type="checkbox" checked={analytics} onChange={(e) => { setAnalytics(e.target.checked); setSaved(false); }} />
          <span>
            <strong>Visit counts</strong>
            <small>We don't count visits today. If we ever do, it will only happen if you tick this.</small>
          </span>
        </label>
      </div>
      <div className="consent-actions">
        <button type="button" className="btn btn-primary" onClick={() => save(prefs, analytics)}>
          Save my choice
        </button>
        <button type="button" className="btn" onClick={() => save(true, true)}>
          Accept all
        </button>
        <button type="button" className="btn" onClick={() => save(false, false)}>
          Only necessary
        </button>
      </div>
      <p className="consent-saved" role="status">
        {saved ? "Saved. You can change this again at any time." : initial ? "" : "You have not chosen yet."}
      </p>
    </div>
  );
}
