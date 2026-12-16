import { HeldMark } from "@/components/touch/HeldStamp";
import { money } from "@/lib/deals";
import { STAGE_LABEL, type LeadRow } from "@/lib/leads";
import { OUTREACH_STATUS_HELP, OUTREACH_STATUS_LABEL } from "@/lib/outreach/status";
import { holdLeft } from "./lead-format";
import { LockIcon } from "./LeadIcons";

export function LeadStatusCell({ r, meId, mine, due, who }: { r: LeadRow; meId: string; mine: boolean; due: LeadRow["followUp"]; who: string }) {
  return (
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
            <span className="lq-st-sub" suppressHydrationWarning>{holdLeft(r.heldAt)}</span>
          </>
        )}
        {r.state === "held" && !mine && (
          <>
            <span className="lq-st lq-st-lock" data-tour="leads-held-lock" title={`${who} has this · ${holdLeft(r.heldAt)}`}>
              <LockIcon />
              Held by {who}
            </span>
            <span className="lq-st-sub" suppressHydrationWarning>{holdLeft(r.heldAt)}</span>
          </>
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
          <>
            <span className="lq-st lq-st-lock" title={`Contacted by ${who === "You" ? "you" : who}`}>
              <LockIcon />
              Contacted
            </span>
            <span className="lq-st-sub">by {who === "You" ? "you" : who}</span>
          </>
        )}
        {r.outreach && (
          <span className={`lq-out lq-out-${r.outreach}`} title={`Outreach: ${OUTREACH_STATUS_HELP[r.outreach]}`}>
            <span className="sr-only">Outreach: </span>
            {OUTREACH_STATUS_LABEL[r.outreach]}
          </span>
        )}
        {r.activities > 0 && (
          <span className="lq-deal" title="Emails sent plus chats, calls and LinkedIn messages logged">
            {r.activities} {r.activities === 1 ? "activity" : "activities"}
          </span>
        )}
        {r.stage && <span className={`lq-stage lq-stage-${r.stage}`}>{STAGE_LABEL[r.stage]}</span>}
        {r.dealValue !== null && (
          <span className="lq-deal">
            {money(r.dealValue)}
            {r.closeOn ? ` · close ${r.closeOn}` : ""}
          </span>
        )}
      </div>
  );
}
