"use client";

import Link from "next/link";
import { useState } from "react";
import { saveConsent } from "@/lib/client/consent";

export function ConsentBanner({ decided: startDecided }: { decided: boolean }) {
  const [decided, setDecided] = useState(startDecided);
  const [choosing, setChoosing] = useState(false);
  const [prefs, setPrefs] = useState(false);
  const [analytics, setAnalytics] = useState(false);

  if (decided) return null;

  const choose = (preferences: boolean, a: boolean) => {
    saveConsent({ preferences, analytics: a });
    setDecided(true);
  };

  return (
    <section className="consent" role="region" aria-label="Cookie choices" data-consent-banner>
      <h2 className="consent-title">Your cookie choices</h2>
      <p className="consent-text">
        We only need one cookie to keep you signed in. With your permission, we also remember small things like light or dark and whether the menu is folded.{" "}
        <Link href="/cookies">What is stored</Link>
      </p>

      {choosing && (
        <div className="consent-choices">
          <label className="consent-row">
            <input type="checkbox" checked disabled />
            <span>
              <strong>Needed</strong>
              <small>Keeps you signed in. Always on.</small>
            </span>
          </label>
          <label className="consent-row">
            <input type="checkbox" checked={prefs} onChange={(e) => setPrefs(e.target.checked)} />
            <span>
              <strong>Remembered settings</strong>
              <small>Light or dark, the menu, and which celebrations you have seen.</small>
            </span>
          </label>
          <label className="consent-row">
            <input type="checkbox" checked={analytics} onChange={(e) => setAnalytics(e.target.checked)} />
            <span>
              <strong>Visit counts</strong>
              <small>We don't count visits today. If we ever do, it will only happen if you tick this.</small>
            </span>
          </label>
        </div>
      )}

      <div className="consent-actions">
        {choosing ? (
          <>
            <button type="button" className="btn btn-primary" onClick={() => choose(prefs, analytics)}>
              Save my choice
            </button>
            <button type="button" className="btn btn-quiet" onClick={() => setChoosing(false)}>
              Back
            </button>
          </>
        ) : (
          <>
            <button type="button" className="btn" onClick={() => choose(true, true)}>
              Accept all
            </button>
            <button type="button" className="btn" onClick={() => choose(false, false)}>
              Only necessary
            </button>
            <button type="button" className="btn btn-quiet" onClick={() => setChoosing(true)}>
              Choose
            </button>
          </>
        )}
      </div>
    </section>
  );
}
