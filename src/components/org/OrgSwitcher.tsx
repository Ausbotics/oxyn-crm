"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { authClient } from "@/lib/client/auth-client";
import "@/app/styles/org.css";

type Membership = { orgId: string; name: string; slug: string; role: "owner" | "admin" | "member"; suspended: boolean; paused: boolean };

const ROLE: Record<Membership["role"], string> = { owner: "Owner", admin: "Admin", member: "Member" };

/** The first letter of the organization's name on a small coloured tile. */
function OrgTile({ name }: { name: string }) {
  const letter = name.trim()[0]?.toUpperCase() ?? "?";
  let h = 0;
  for (const ch of name) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  const hues = ["blue", "teal", "violet", "orange", "green", "magenta", "sky", "indigo"];
  const hue = hues[h % hues.length];
  const colours = { "--org": `var(--g-${hue})`, "--org-wash": `var(--g-${hue}-wash)`, "--org-ink": `var(--g-${hue}-ink)` } as React.CSSProperties;
  return (
    <span className="org-tile" aria-hidden="true" style={colours}>
      {letter}
    </span>
  );
}

/**
 * The current organization's name at the top of the side bar, with a menu to switch to
 * another organization the person belongs to, or create a new one.
 * Folded side bar: just the tile; the menu opens beside it.
 */
export function OrgSwitcher({ current, memberships }: { current: { id: string; name: string }; memberships: Membership[] }) {
  const ref = useRef<HTMLDetailsElement>(null);
  const [switching, setSwitching] = useState<string | null>(null);
  const [problem, setProblem] = useState("");
  const me = memberships.find((m) => m.orgId === current.id);

  useEffect(() => {
    const outside = (e: PointerEvent) => {
      if (ref.current?.open && !ref.current.contains(e.target as Node)) ref.current.open = false;
    };
    const escape = (e: KeyboardEvent) => {
      if (e.key === "Escape" && ref.current?.open) {
        ref.current.open = false;
        ref.current.querySelector("summary")?.focus();
      }
    };
    document.addEventListener("pointerdown", outside);
    document.addEventListener("keydown", escape);
    return () => {
      document.removeEventListener("pointerdown", outside);
      document.removeEventListener("keydown", escape);
    };
  }, []);

  async function open(orgId: string) {
    if (switching) return;
    setProblem("");
    setSwitching(orgId);
    const { error } = await authClient.organization.setActive({ organizationId: orgId }).catch(() => ({ error: { message: "offline" } }));
    if (error) {
      setSwitching(null);
      setProblem("Couldn't switch just now. Please try again.");
      return;
    }
    // Home of the other organization, loaded fresh so nothing from this one stays on screen.
    window.location.assign("/");
  }

  return (
    <details ref={ref} className="org-switch">
      <summary aria-label={`Organization: ${current.name}. Switch or create an organization`} data-tip={current.name}>
        <OrgTile name={current.name} />
        <span className="org-now">
          <span className="org-name">{current.name}</span>
          {me && <span className="org-role">{ROLE[me.role]}</span>}
        </span>
        <svg className="org-chev" viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M8 10l4-4 4 4M8 14l4 4 4-4" />
        </svg>
      </summary>
      <div className="org-pop" role="group" aria-label="Your organizations">
        <span className="org-pop-label">Your organizations</span>
        <ul className="org-list">
          {memberships.map((m) => {
            const isNow = m.orgId === current.id;
            const blocked = m.suspended || m.paused;
            const reason = m.suspended ? "Paused by OxynCRM" : "You are paused here";
            return (
              <li key={m.orgId}>
                <button
                  type="button"
                  aria-current={isNow ? "true" : undefined}
                  className="org-item"
                  disabled={isNow || blocked || Boolean(switching)}
                  data-blocked={blocked || undefined}
                  title={blocked ? reason : undefined}
                  onClick={() => open(m.orgId)}
                >
                  <OrgTile name={m.name} />
                  <span className="org-item-text">
                    <b>{m.name}</b>
                    <span>{blocked ? reason : switching === m.orgId ? "Opening…" : ROLE[m.role]}</span>
                  </span>
                  {isNow && (
                    <svg className="org-check" viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                      <path d="M5 12.5l4.5 4.5L19 7" />
                    </svg>
                  )}
                </button>
              </li>
            );
          })}
        </ul>
        {problem && (
          <p className="org-problem" role="alert">
            {problem}
          </p>
        )}
        <hr />
        <Link href="/signup/organization" className="org-new">
          <span className="org-plus" aria-hidden="true">
            +
          </span>
          Create another organization
        </Link>
      </div>
    </details>
  );
}
