"use client";

import { useOptimistic, useState, useTransition } from "react";
import { cancelInvite, resendInvite } from "@/app/team-actions";
import { ConfirmButton } from "@/components/ConfirmButton";
import { PendingLabel } from "@/components/SubmitButton";
import { CardHead, Empty } from "@/components/ui";
import { InviteNotice } from "./InviteNotice";

export type PendingInvite = {
  id: string;
  email: string;
  role: "owner" | "admin" | "member";
  inviterName: string | null;
  link: string;
  expiresAt: string;
  expired: boolean;
  when: string;
};

const ROLE_LABEL = { owner: "Owner", admin: "Admin", member: "Member" } as const;

export function InviteList({ invites }: { invites: PendingInvite[] }) {
  const [gone, hide] = useOptimistic<string[], string>([], (list, id) => [...list, id]);
  const shown = invites.filter((i) => !gone.includes(i.id));
  const [open, setOpen] = useState<{ email: string; link: string } | null>(null);
  const [renewing, setRenewing] = useState<string | null>(null);
  const [error, setError] = useState("");
  const [, startTransition] = useTransition();

  const renew = (id: string) => {
    setError("");
    setRenewing(id);
    startTransition(async () => {
      try {
        const r = await resendInvite(id);
        if (r.error || !r.link || !r.email) setError(r.error ?? "Couldn't make a new link. Please try again.");
        else setOpen({ email: r.email, link: r.link });
      } catch {
        setError("Couldn't make a new link. Please try again.");
      } finally {
        setRenewing(null);
      }
    });
  };

  return (
    <div className="stack-sm">
      {open && <InviteNotice email={open.email} url={open.link} onHide={() => setOpen(null)} />}
      {error && (
        <div className="notice notice-error" role="alert">
          {error}
        </div>
      )}
      <section className="card" aria-labelledby="pending-title" data-tour="invite-list">
        <CardHead id="pending-title" title="Waiting to join" sub="Invite links work for 7 days. Make a new one if it runs out.">
          <span className="os-count">{shown.length === 0 ? "None" : `${shown.length} open`}</span>
        </CardHead>
        {shown.length === 0 ? (
          <Empty small title="No open invites">
            When you invite someone, they show up here until they join.
          </Empty>
        ) : (
          <ul className="invite-list">
            {shown.map((i) => (
              <li key={i.id} className={`invite-row${i.expired ? " is-expired" : ""}`}>
                <div className="invite-who-wrap">
                  <span className="invite-av" aria-hidden="true">{i.email.charAt(0)}</span>
                  <div className="invite-who">
                    <b title={i.email}>{i.email}</b>
                    <span>
                      <span className="invite-role">{ROLE_LABEL[i.role]}</span>
                      {i.inviterName ? ` invited by ${i.inviterName} · ` : " "}
                      <span className={i.expired ? "invite-late" : undefined}>{i.when}</span>
                    </span>
                  </div>
                </div>
                <div className="invite-acts" data-tour="invite-acts">
                  {!i.expired && (
                    <button type="button" className="btn btn-sm" data-tip="Shows the invite link so you can copy it" onClick={() => setOpen({ email: i.email, link: i.link })}>
                      Show link
                    </button>
                  )}
                  <button type="button" className="btn btn-sm" data-tip="Makes a fresh link that works again" onClick={() => renew(i.id)} disabled={renewing === i.id} aria-busy={renewing === i.id || undefined}>
                    <PendingLabel pending={renewing === i.id} pendingText="Making…">
                      New link
                    </PendingLabel>
                  </button>
                  <form
                    className="confirm"
                    action={async () => {
                      hide(i.id);
                      if (open?.email === i.email) setOpen(null);
                      try {
                        const r = await cancelInvite(i.id);
                        if (r.error) setError(r.error);
                      } catch {
                        setError("Couldn't cancel that invite. Please try again.");
                      }
                    }}
                  >
                    <ConfirmButton className="btn btn-sm btn-quiet btn-danger" label="Cancel" confirmLabel="Cancel this invite?" pendingText="Cancelling…" tip="Stops this invite from working" />
                  </form>
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
