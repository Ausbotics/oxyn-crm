"use client";

import { ShareMenu } from "./share/ShareMenu";
import "./share.css";

/**
 * The share card on one email's page. The links and the "share with a teammate" choice live in the
 * Share button's panel (ShareMenu), which looks up the current state itself.
 * `shareUrl` is the older per-email link, kept in the props so existing pages keep compiling.
 */
export function ShareCard({ emailId, shareUrl }: { emailId: string; shareUrl?: string | null }) {
  return (
    <section className="card" aria-labelledby="share-heading" style={{ overflow: "visible" }} data-tour="email-share">
      <div className="card-head">
        <h2 id="share-heading">Share these results</h2>
      </div>
      <div className="share-card">
        <p className="share-text">Send a read-only link to anyone, or share with a teammate. Your private notes are never included.</p>
        <div data-tour="email-share-btn">
          <ShareMenu kind="email" targetId={emailId} label="Share…" />
        </div>
      </div>
    </section>
  );
}
