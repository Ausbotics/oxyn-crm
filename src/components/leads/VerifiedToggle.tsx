"use client";

import { useState, useTransition } from "react";
import { setLeadVerified } from "@/app/lead-actions";

export function VerifiedToggle({ leadId, verified, since }: { leadId: string; verified: boolean; since: string | null }) {
  const [on, setOn] = useState(verified);
  const [pending, start] = useTransition();
  return (
    <div className="field">
      <label style={{ display: "flex", gap: 8, alignItems: "center" }}>
        <input
          type="checkbox"
          checked={on}
          disabled={pending}
          onChange={(e) => {
            const next = e.target.checked;
            setOn(next);
            start(async () => {
              try {
                await setLeadVerified(leadId, next);
              } catch {
                setOn(!next);
              }
            });
          }}
        />
        Verified by user{on && since ? ` (verified ${since})` : ""}
      </label>
      <span className="hint">
        When checked, this lead skips the outreach profile rules and can be emailed even with incomplete details. Do-not-contact tags, replies and the email sequence still apply.
      </span>
    </div>
  );
}
