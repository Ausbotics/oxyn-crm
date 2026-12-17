"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import { createAccessLink, revokeAccessLink } from "@/app/lead-actions";
import { CopyTextButton } from "@/components/Copy";
import { When } from "@/components/When";
import { formatLinkHours, isValidLinkHours, LINK_HOURS_DEFAULT, LINK_HOURS_MAX, LINK_HOURS_PRESETS, type AccessLinkStatus } from "@/lib/access-links";

export type AccessLinkItem = {
  id: string;
  url: string;
  status: AccessLinkStatus;
  createdAt: string;
  expiresAt: string;
  /** The lifetime chosen when it was made, in hours. */
  hours: number;
  revokedAt: string | null;
  by: string | null;
  revokedBy: string | null;
};

const STATUS: Record<AccessLinkStatus, { label: string; pill: string }> = {
  active: { label: "Active", pill: "pill-ok" },
  expired: { label: "Expired", pill: "" },
  revoked: { label: "Revoked", pill: "pill-paused" },
};

/** Tutorial-site access links for a lead: make one, copy it, revoke it. */
export function AccessLinks({ leadId, items }: { leadId: string; items: AccessLinkItem[] }) {
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const [choice, setChoice] = useState<string>(String(LINK_HOURS_DEFAULT));
  const [custom, setCustom] = useState("");
  const active = items.filter((i) => i.status === "active").length;
  const hours = choice === "custom" ? Number(custom) : Number(choice);
  const hoursOk = isValidLinkHours(hours);

  return (
    <div className="rec-pad">
      <p className="small muted">
        A link lets this person into the tutorial site for as long as you choose, up to {formatLinkHours(LINK_HOURS_MAX)}. Send it to them yourself; anyone with the link can open it until it expires or is revoked.
      </p>
      <div style={{ display: "flex", gap: 8, alignItems: "center", flexWrap: "wrap" }}>
        <label htmlFor={`link-hours-${leadId}`} className="small">
          Lasts
        </label>
        <select
          id={`link-hours-${leadId}`}
          className="input"
          style={{ width: "auto" }}
          value={choice}
          disabled={pending}
          onChange={(e) => setChoice(e.target.value)}
        >
          {LINK_HOURS_PRESETS.map((h) => (
            <option key={h} value={String(h)}>
              {formatLinkHours(h)}
              {h === LINK_HOURS_DEFAULT ? " (default)" : ""}
            </option>
          ))}
          <option value="custom">Custom hours…</option>
        </select>
        {choice === "custom" && (
          <input
            type="number"
            inputMode="numeric"
            min={1}
            max={LINK_HOURS_MAX}
            step={1}
            className="input"
            style={{ width: 90 }}
            aria-label={`Hours, 1 to ${LINK_HOURS_MAX}`}
            aria-invalid={custom !== "" && !hoursOk ? true : undefined}
            placeholder="Hours"
            value={custom}
            disabled={pending}
            onChange={(e) => setCustom(e.target.value)}
          />
        )}
        <button
          type="button"
          className="a-btn a-btn-sm"
          disabled={pending || !hoursOk}
          aria-busy={pending || undefined}
          onClick={() => {
            setError(null);
            start(async () => {
              const r = await createAccessLink(leadId, hours).catch(() => ({ error: "Couldn't make the link just now. Please try again." }));
              if (r.error) setError(r.error);
            });
          }}
        >
          {pending ? "Making the link…" : "Generate access link"}
        </button>
        {choice === "custom" && custom !== "" && !hoursOk && (
          <span className="small error">Whole hours from 1 to {LINK_HOURS_MAX}.</span>
        )}
        {active > 0 && <span className="small faint">{active === 1 ? "1 active link" : `${active} active links`}</span>}
      </div>
      {error && (
        <span className="error" role="alert">
          {error}
        </span>
      )}
      {items.length > 0 && (
        <ol className="rec-timeline" style={{ padding: 0 }}>
          {items.map((i) => (
            <AccessLinkRow key={i.id} leadId={leadId} item={i} onError={setError} />
          ))}
        </ol>
      )}
    </div>
  );
}

function AccessLinkRow({ leadId, item, onError }: { leadId: string; item: AccessLinkItem; onError: (e: string | null) => void }) {
  const [armed, setArmed] = useState(false);
  const [pending, start] = useTransition();
  const timer = useRef<number | undefined>(undefined);
  useEffect(() => () => window.clearTimeout(timer.current), []);
  const s = STATUS[item.status];

  return (
    <li>
      <div>
        <div className="t-head">
          <span className={`pill ${s.pill}`}>{s.label}</span>
          {item.status === "revoked" ? (
            <span>
              revoked <When at={item.revokedAt} />
              {item.revokedBy ? ` by ${item.revokedBy}` : ""}
            </span>
          ) : (
            <span>
              {formatLinkHours(item.hours)} link · {item.status === "active" ? "expires" : "expired"} <When at={item.expiresAt} />
            </span>
          )}
          <span>
            made <When at={item.createdAt} />
            {item.by ? ` by ${item.by}` : ""}
          </span>
        </div>
        {item.status === "active" ? (
          <>
            <p style={{ wordBreak: "break-all" }}>
              <code>{item.url}</code>
            </p>
            <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
              <CopyTextButton text={item.url} label="Copy link" />
              <button
                type="button"
                className="btn btn-sm"
                disabled={pending}
                aria-busy={pending || undefined}
                data-armed={armed && !pending ? "" : undefined}
                onClick={() => {
                  if (!armed) {
                    setArmed(true);
                    window.clearTimeout(timer.current);
                    timer.current = window.setTimeout(() => setArmed(false), 4000);
                    return;
                  }
                  window.clearTimeout(timer.current);
                  setArmed(false);
                  onError(null);
                  start(async () => {
                    const r = await revokeAccessLink(leadId, item.id).catch(() => ({ error: "Couldn't revoke the link just now. Please try again." }));
                    if (r.error) onError(r.error);
                  });
                }}
              >
                {pending ? "Revoking…" : armed ? "Yes, revoke it" : "Revoke"}
              </button>
            </div>
          </>
        ) : null}
      </div>
    </li>
  );
}
