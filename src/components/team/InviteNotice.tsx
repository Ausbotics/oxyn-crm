"use client";

import { CopyTextButton } from "@/components/Copy";

/** Shown after making an invite link: the link to send, ready to copy. The app never sends email itself. */
export function InviteNotice({ email, url, onHide }: { email: string; url: string; onHide?: () => void }) {
  return (
    <section className="notice notice-info invite-notice" role="status" aria-label="Invite link" data-tour="invite-notice">
      <div className="invite-body">
        <div className="invite-top">
          <h2 className="card-title">Send this link to {email}</h2>
          {onHide && (
            <button type="button" className="btn btn-quiet btn-sm" onClick={onHide}>
              Hide
            </button>
          )}
        </div>
        <p>Share it on WhatsApp, Slack or email. They open it, make their account with this email, and they&apos;re in. It works once and expires in 7 days.</p>
        <div className="invite-link">
          <div className="code-line">{url}</div>
          <CopyTextButton text={url} label="Copy invite link" />
        </div>
      </div>
    </section>
  );
}
