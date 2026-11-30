import Link from "next/link";
import { deleteLead, unlockLead } from "@/app/lead-actions";
import { ConfirmButton } from "@/components/ConfirmButton";
import { ShareMenu } from "@/components/share/ShareMenu";
import { TrackButton } from "@/components/TrackEmail";
import { HeldMark } from "@/components/touch/HeldStamp";
import { POINTS_MAX, POINTS_SENT } from "@/lib/game";
import type { LeadRow } from "@/lib/leads";
import { EditLead } from "./EditLead";
import type { LeadSuggestions } from "./LeadFields";
import { Bolt, LockIcon } from "./LeadIcons";
import { hue, leftMs, span } from "./lead-format";

/** One lead in the list: who they are, what this person can do with them, and the share and edit buttons. */
export function LeadRowItem({ r, meId, isAdmin, suggestions }: { r: LeadRow; meId: string; isAdmin: boolean; suggestions: LeadSuggestions }) {
  const mine = r.heldBy === meId;
  const who = mine ? "You" : (r.heldByName ?? "A teammate");
  const canSee = r.emailId && (mine || isAdmin);
  const due = r.state === "contacted" && mine ? r.followUp : null;
  const locked = r.state !== "open" && !(r.state === "held" && mine) && !due;
  const label = r.name || r.email;
  const sub = [r.title, r.company, r.country].filter(Boolean).join(" · ");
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
      <div className="a-row-main lq-main">
        <span className="a-row-title" title={label}>
          {label}
        </span>
        <span className="a-row-sub" title={sub || r.email}>
          {sub || (r.name ? r.email : "")}
        </span>
        {tagList.length > 0 && (
          <span className="lq-tags">
            {tagList.slice(0, 4).map((t) => (
              <span className="lq-tag" key={t}>
                {t}
              </span>
            ))}
            {tagList.length > 4 && <span className="lq-tag">+{tagList.length - 4}</span>}
          </span>
        )}
      </div>
      <div className="lq-acts">
        {r.state === "open" && (
          <span className="lq-pts" title={`${POINTS_SENT} for logging the email, ${POINTS_MAX - POINTS_SENT} more because it's a lead`}>
            <Bolt />
            +{POINTS_MAX}
          </span>
        )}
        {r.state === "open" && (
          <TrackButton lead={{ id: r.id, email: r.email, name: r.name ?? null, company: r.company ?? null }} className="a-btn a-btn-sm" tour="leads-email">
            Email
          </TrackButton>
        )}
        {r.state === "held" && mine && (
          <>
            <HeldMark userId={meId} id={r.id} />
            <span className="lq-pts lq-pts-orange">{span(leftMs(r.heldAt))} left</span>
            {r.emailId && (
              <Link href={`/emails/${r.emailId}`} className="a-btn a-btn-sm a-c-orange" data-tour="leads-finish">
                Finish draft
              </Link>
            )}
          </>
        )}
        {r.state === "held" && !mine && (
          <span className="lq-lock" data-tour="leads-held-lock">
            <LockIcon />
            {who} has this · frees in {span(leftMs(r.heldAt))}
          </span>
        )}
        {due && (
          <>
            <span className="lq-pts lq-pts-orange">Follow-up due</span>
            <TrackButton
              className="a-btn a-btn-sm"
              followUp={{ parentId: due.emailId, recipient: r.email, step: due.step + 1, name: (r.name ?? "").split(" ")[0] || r.email, subject: due.subject }}
            >
              Follow up
            </TrackButton>
          </>
        )}
        {r.state === "contacted" && !due && (
          <span className="lq-lock">
            <LockIcon />
            Contacted by {who === "You" ? "you" : who}
          </span>
        )}
        {r.state === "contacted" && canSee && (
          <Link href={`/emails/${r.emailId}`} className="a-btn a-btn-sm a-btn-ghost">
            See email
          </Link>
        )}
        {isAdmin && (r.state === "contacted" || (r.state === "held" && !mine)) && (
          <form action={unlockLead.bind(null, r.id)} data-tour="leads-unlock">
            <ConfirmButton label="Unlock" confirmLabel="Click again to unlock" pendingText="Unlocking…" className="lq-quiet a-cap" tip="Makes this lead free to email again" />
          </form>
        )}
        {r.state === "open" && isAdmin && (
          <form action={deleteLead.bind(null, r.id)}>
            <ConfirmButton label="Delete" confirmLabel="Click again to delete" pendingText="Deleting…" className="lq-quiet lq-del a-cap" tip="Removes this lead from the list" />
          </form>
        )}
      </div>
      <div className="lq-tools" data-tour="leads-row-tools">
        <ShareMenu kind="lead" targetId={r.id} label="Share" />
        <EditLead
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
      </div>
    </div>
  );
}
