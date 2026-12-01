"use client";

import Link from "next/link";
import { useOptimistic } from "react";
import { deleteLead, lockLead, unlockLead } from "@/app/lead-actions";
import { ConfirmButton } from "@/components/ConfirmButton";
import { SubmitButton } from "@/components/SubmitButton";
import { ShareMenu } from "@/components/share/ShareMenu";
import { TrackButton } from "@/components/TrackEmail";
import { HeldMark } from "@/components/touch/HeldStamp";
import { POINTS_MAX, POINTS_SENT } from "@/lib/game";
import type { LeadRow } from "@/lib/leads";
import { EditLead } from "./EditLead";
import type { LeadSuggestions } from "./LeadFields";
import { Bolt, LockIcon } from "./LeadIcons";
import { RowMenu } from "./RowMenu";
import { hue, leftMs, span } from "./lead-format";

/** A change the person just made, shown before the server answers. */
type Change = { kind: "lock"; at: number } | { kind: "unlock" } | { kind: "delete" };

/** The row as it will look once the change is saved. The server refresh replaces it either way. */
function withChange(r: LeadRow, change: Change | null, meId: string): LeadRow {
  if (change?.kind === "lock") {
    return { ...r, state: "held", heldBy: meId, heldByName: null, heldAt: new Date(change.at), emailId: null, contactedAt: null, followUp: null };
  }
  if (change?.kind === "unlock") {
    return { ...r, state: "open", heldBy: null, heldByName: null, heldAt: null, emailId: null, contactedAt: null, followUp: null };
  }
  return r;
}

/**
 * One lead in the list, in columns: who (name, email, tags), where they work (company, role, place),
 * where the lead stands, then one main button and a "⋯" menu with everything else.
 * Lock, unlock and delete show at once. If the server says no, the row goes back and a notice shows on the list.
 */
export function LeadRowItem({ r: row, meId, isAdmin, suggestions }: { r: LeadRow; meId: string; isAdmin: boolean; suggestions: LeadSuggestions }) {
  const [change, showChange] = useOptimistic<Change | null, Change>(null, (_before, next) => next);
  // A deleted lead leaves the list at once.
  if (change?.kind === "delete") return null;
  const r = withChange(row, change, meId);
  // Each action runs as a form action, so the change above is shown until the server has answered.
  const lockIt = async () => {
    showChange({ kind: "lock", at: Date.now() });
    await lockLead(row.id);
  };
  const unlockIt = async () => {
    showChange({ kind: "unlock" });
    await unlockLead(row.id);
  };
  const deleteIt = async () => {
    showChange({ kind: "delete" });
    await deleteLead(row.id);
  };
  const mine = r.heldBy === meId;
  const who = mine ? "You" : (r.heldByName ?? "A teammate");
  const canSee = r.emailId && (mine || isAdmin);
  const due = r.state === "contacted" && mine ? r.followUp : null;
  const locked = r.state !== "open" && !(r.state === "held" && mine) && !due;
  // The holder's own draft has "Finish draft" and a due follow-up has "Follow up"; every other lead gets "Email".
  // A contacted lead can't be emailed again (its follow-up is the next step), so it gets no Email button.
  const showEmail = r.state !== "contacted" && !(r.state === "held" && mine && r.emailId);
  const canLog = r.state === "open" || (r.state === "held" && mine);
  const label = r.name || r.email;
  const place = [r.city, r.country].filter(Boolean).join(", ");
  const where = [place, r.industry].filter(Boolean).join(" · ");
  const tagList = (r.tags ?? "")
    .split(",")
    .map((t) => t.trim())
    .filter(Boolean);
  const added = r.addedByName
    ? `Added by ${r.addedByName === "You" ? "you" : r.addedByName} on ${r.createdAt.toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" })}`
    : undefined;
  return (
    <div className={`a-row lq-row${locked ? " a-muted" : ""}`} data-tour="leads-row">
      <span className={`a-avatar ${hue(r.id)}`} aria-hidden="true">
        {label.trim()[0]?.toUpperCase() ?? "?"}
      </span>

      {/* Who: name, email, the first two tags (the rest as "+n", all of them on hover). */}
      <div className="a-row-main lq-main">
        <span className="a-row-title" title={label}>
          {label}
        </span>
        {r.name && (
          <span className="a-row-sub lq-email" title={r.email}>
            {r.email}
          </span>
        )}
        {tagList.length > 0 && (
          <span className="lq-tags" title={tagList.join(", ")}>
            {tagList.slice(0, 2).map((t) => (
              <span className="lq-tag" key={t}>
                {t}
              </span>
            ))}
            {tagList.length > 2 && <span className="lq-tag lq-tag-more">+{tagList.length - 2}</span>}
          </span>
        )}
      </div>

      {/* Where they work: company, role, place and industry. */}
      <div className="lq-co">
        <span className="lq-co-name" title={r.company ?? undefined}>
          {r.company || <span className="lq-none">No company</span>}
        </span>
        {r.title && (
          <span className="lq-co-sub" title={r.title}>
            {r.title}
          </span>
        )}
        {where && (
          <span className="lq-co-sub lq-co-place" title={where}>
            {where}
          </span>
        )}
      </div>

      {/* Where the lead stands: a small dot (or lock) and a short line under it. */}
      <div className="lq-status">
        {r.state === "open" && (
          <span className="lq-st lq-st-open">
            <i aria-hidden="true" />
            Open
          </span>
        )}
        {r.state === "held" && mine && (
          <>
            <HeldMark userId={meId} id={r.id} />
            <span className="lq-st lq-st-mine">
              <i aria-hidden="true" />
              Held by you
            </span>
            <span className="lq-st-sub" suppressHydrationWarning>{span(leftMs(r.heldAt))} left</span>
          </>
        )}
        {r.state === "held" && !mine && (
          <span className="lq-st lq-st-lock" data-tour="leads-held-lock" title={`${who} has this · frees in ${span(leftMs(r.heldAt))}`}>
            <LockIcon />
            <span className="lq-st-text">
              {who} has this
              <span className="lq-st-sub" suppressHydrationWarning>frees in {span(leftMs(r.heldAt))}</span>
            </span>
          </span>
        )}
        {due && (
          <>
            <span className="lq-st lq-st-mine">
              <i aria-hidden="true" />
              Follow-up due
            </span>
            <span className="lq-st-sub">Contacted by you</span>
          </>
        )}
        {r.state === "contacted" && !due && (
          <span className="lq-st lq-st-lock" title={`Contacted by ${who === "You" ? "you" : who}`}>
            <LockIcon />
            <span className="lq-st-text">
              Contacted
              <span className="lq-st-sub">by {who === "You" ? "you" : who}</span>
            </span>
          </span>
        )}
      </div>

      {/* One main button, then the "⋯" menu with everything else. */}
      <div className="lq-acts">
        {r.state === "open" && (
          <span className="lq-pts" title={`${POINTS_SENT} for logging the email, ${POINTS_MAX - POINTS_SENT} more because it's a lead`}>
            <Bolt />+{POINTS_MAX}
          </span>
        )}
        {/* Open leads and your own hold: Email. A lead a teammate holds still opens the form, and saving
            tells you who has it. Contacted leads have no Email button. */}
        {showEmail && (
          <TrackButton
            lead={{ id: r.id, email: r.email, name: r.name ?? null, company: r.company ?? null }}
            className={`a-btn a-btn-sm${canLog ? "" : " a-btn-ghost"}`}
            tour="leads-email"
          >
            Email
          </TrackButton>
        )}
        {r.state === "held" && mine && r.emailId && (
          <Link href={`/emails/${r.emailId}`} className="a-btn a-btn-sm a-c-orange" data-tour="leads-finish">
            Finish draft
          </Link>
        )}
        {due && (
          <TrackButton
            className="a-btn a-btn-sm"
            followUp={{ parentId: due.emailId, recipient: r.email, step: due.step + 1, name: (r.name ?? "").split(" ")[0] || r.email, subject: due.subject }}
          >
            Follow up
          </TrackButton>
        )}

        <RowMenu label={label} tour="leads-row-tools">
          {r.state === "open" && (
            <form action={lockIt}>
              <SubmitButton className="rm-item" pendingText="Locking…" title="Hold this lead for you, without logging an email">
                <LockIcon />
                Lock for me
              </SubmitButton>
            </form>
          )}
          {r.state === "contacted" && canSee && (
            <Link href={`/emails/${r.emailId}`} role="menuitem" className="rm-item">
              <svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <rect x="3.5" y="5.5" width="17" height="13" rx="2.5" />
                <path d="m4.5 7.5 7.5 5.5 7.5-5.5" />
              </svg>
              See email
            </Link>
          )}
          <div className="rm-share" data-keep-open>
            <ShareMenu kind="lead" targetId={r.id} label="Share" />
          </div>
          <EditLead
            asItem
            id={r.id}
            label={label}
            suggestions={suggestions}
            open={r.state === "open"}
            note={added}
            details={{
              email: r.email,
              name: r.name,
              company: r.company,
              title: r.title,
              phone: r.phone,
              website: r.website,
              city: r.city,
              country: r.country,
              industry: r.industry,
              source: r.source,
              tags: r.tags,
              notes: r.notes,
            }}
          />
          {isAdmin && (r.state === "contacted" || (r.state === "held" && !mine)) && (
            <form action={unlockIt} data-keep-open data-tour="leads-unlock">
              <ConfirmButton label="Unlock" confirmLabel="Click again to unlock" pendingText="Unlocking…" className="rm-item" tip="Makes this lead free to email again" />
            </form>
          )}
          {r.state === "open" && isAdmin && (
            <form action={deleteIt} data-keep-open>
              <ConfirmButton label="Delete" confirmLabel="Click again to delete" pendingText="Deleting…" className="rm-item rm-danger" tip="Removes this lead from the list" />
            </form>
          )}
          {/* The time left and the date depend on the clock and time zone, so the browser may word them slightly differently. */}
          {added && <div className="rm-note" suppressHydrationWarning>{added}</div>}
        </RowMenu>
      </div>
    </div>
  );
}
