"use client";

import Link from "next/link";
import { useState } from "react";
import { saveConsent } from "@/lib/client/consent";
import { CONSENT_SNOOZE_COOKIE, CONSENT_SNOOZE_MAX_AGE } from "@/lib/consent";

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

  /** Close for a day without choosing: only the necessary cookie is used meanwhile. */
  const later = () => {
    try {
      const secure = window.location.protocol === "https:" ? "; secure" : "";
      document.cookie = `${CONSENT_SNOOZE_COOKIE}=1; path=/; max-age=${CONSENT_SNOOZE_MAX_AGE}; samesite=lax${secure}`;
    } catch {
      // Cookies blocked: it just closes for this visit.
    }
    setDecided(true);
  };

  return (
    <section className="consent" role="region" aria-label="Cookie choices" data-consent-banner>
      <button type="button" className="consent-close" onClick={later} aria-label="Close for now. We'll ask again tomorrow, and only use the necessary cookie until then." title="Close for now">
        <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
          <path d="M6 6l12 12M18 6L6 18" />
        </svg>
      </button>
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
