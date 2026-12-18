"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import { createAccessLink, revokeAccessLink } from "@/app/lead-actions";
import { CopyTextButton } from "@/components/Copy";
import { Select, type SelectOption } from "@/components/Select";
import { When } from "@/components/When";
import { ACCESS_LINK_MAX_HOURS, ACCESS_LINK_PRESETS, accessLinkHoursProblem, type AccessLinkStatus } from "@/lib/access-links";

export type AccessLinkItem = {
  id: string;
  url: string;
  status: AccessLinkStatus;
  createdAt: string;
  expiresAt: string;
  revokedAt: string | null;
  by: string | null;
  revokedBy: string | null;
};

const STATUS: Record<AccessLinkStatus, { label: string; pill: string }> = {
  active: { label: "Active", pill: "pill-ok" },
  expired: { label: "Expired", pill: "" },
  revoked: { label: "Revoked", pill: "pill-paused" },
};

const CUSTOM = "custom";
const LENGTHS: SelectOption[] = [
  ...ACCESS_LINK_PRESETS.map((p, i) => ({ value: `p${i}`, label: p.label })),
  { value: CUSTOM, label: "Custom…" },
];

/** The hours picked, or an error to show. Custom days and hours add up; an empty box counts as 0. */
function pickedHours(length: string, days: string, hours: string): { hours: number } | { error: string } {
  if (length !== CUSTOM) return { hours: ACCESS_LINK_PRESETS[Number(length.slice(1))]?.hours ?? 24 };
  const d = days.trim() === "" ? 0 : Number(days);
  const h = hours.trim() === "" ? 0 : Number(hours);
  if (!Number.isInteger(d) || !Number.isInteger(h) || d < 0 || h < 0) return { error: "Days and hours must be whole numbers." };
  const total = d * 24 + h;
  const problem = accessLinkHoursProblem(total);
  return problem ? { error: problem } : { hours: total };
}

/** Tutorial-site access links for a lead: make one, copy it, revoke it. */
export function AccessLinks({ leadId, items }: { leadId: string; items: AccessLinkItem[] }) {
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const [length, setLength] = useState("p2");
  const [days, setDays] = useState("");
  const [hours, setHours] = useState("");
  const active = items.filter((i) => i.status === "active").length;
  const custom = length === CUSTOM;

  return (
    <div className="rec-pad">
      <p className="small muted">
        A link lets this person into the tutorial site for as long as you pick, up to 30 days. Send it to them yourself; anyone with the link can open it until it expires or is revoked.
      </p>
      <div style={{ display: "flex", gap: 8, alignItems: "center", flexWrap: "wrap" }}>
        <Select size="sm" aria-label="How long the link lasts" value={length} onChange={setLength} options={LENGTHS} disabled={pending} menuMinWidth={140} />
        {custom && (
          <>
            <label className="small" style={{ display: "flex", gap: 4, alignItems: "center" }}>
              <input
                type="number"
                className="input"
                style={{ width: 72 }}
                min={0}
                max={30}
                step={1}
                inputMode="numeric"
                placeholder="0"
                value={days}
                onChange={(e) => setDays(e.target.value)}
                disabled={pending}
              />
              days
            </label>
            <label className="small" style={{ display: "flex", gap: 4, alignItems: "center" }}>
              <input
                type="number"
                className="input"
                style={{ width: 72 }}
                min={0}
                max={ACCESS_LINK_MAX_HOURS}
                step={1}
                inputMode="numeric"
                placeholder="0"
                value={hours}
                onChange={(e) => setHours(e.target.value)}
                disabled={pending}
              />
              hours
            </label>
          </>
        )}
        <button
          type="button"
          className="a-btn a-btn-sm"
          disabled={pending}
          aria-busy={pending || undefined}
          onClick={() => {
            setError(null);
            const picked = pickedHours(length, days, hours);
            if ("error" in picked) {
              setError(picked.error);
              return;
            }
            start(async () => {
              const r = await createAccessLink(leadId, picked.hours).catch(() => ({ error: "Couldn't make the link just now. Please try again." }));
              if (r.error) setError(r.error);
            });
          }}
        >
          {pending ? "Making the link…" : "Generate access link"}
        </button>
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
              {item.status === "active" ? "expires" : "expired"} <When at={item.expiresAt} />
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
