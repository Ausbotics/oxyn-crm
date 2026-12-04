"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import type { CSSProperties, ReactNode } from "react";
import { HomeLine, InsightsLine, LeadsLine, PlatformLine, ProfileLine, SettingsLine, SharedLine, TeamLine, TemplatesLine, TrophyLine } from "./NavIcons";

type Item = { href: string; label: string; icon: ReactNode; active: boolean };
type Group = { label?: string; items: Item[] };

/** The pages, in two small groups: the daily work, then you and your workspace. Quiet line icons; the current page is a soft card. */
export function Nav({ admin, superAdmin = false }: { admin: boolean; superAdmin?: boolean }) {
  const path = usePathname();
  const groups: Group[] = [
    {
      items: [
        { href: "/", label: "Home", icon: <HomeLine />, active: path === "/" || path.startsWith("/emails") },
        { href: "/leads", label: "Leads", icon: <LeadsLine />, active: path.startsWith("/leads") },
        { href: "/templates", label: "Templates", icon: <TemplatesLine />, active: path.startsWith("/templates") },
        { href: "/campaigns", label: "Campaigns", icon: <TrophyLine />, active: path.startsWith("/campaigns") },
        { href: "/insights", label: "Insights", icon: <InsightsLine />, active: path.startsWith("/insights") },
        { href: "/leaderboard", label: "Leaderboard", icon: <TrophyLine />, active: path.startsWith("/leaderboard") },
      ],
    },
    {
      label: "Workspace",
      items: [
        { href: "/profile", label: "Profile", icon: <ProfileLine />, active: path === "/profile" },
        ...(admin ? [{ href: "/billing", label: "Billing", icon: <SettingsLine />, active: path.startsWith("/billing") }] : []),
        ...(admin ? [{ href: "/team", label: "Team", icon: <TeamLine />, active: path.startsWith("/team") }] : []),
        { href: "/shares", label: "Shared", icon: <SharedLine />, active: path.startsWith("/shares") },
        { href: "/settings", label: "Settings", icon: <SettingsLine />, active: path.startsWith("/settings") || path === "/account" },
        ...(superAdmin ? [{ href: "/admin", label: "Platform admin", icon: <PlatformLine />, active: path.startsWith("/admin") }] : []),
      ],
    },
  ];
  let n = 1; // running position for the phone drawer's one-after-another entrance (0 is the Log button above)
  return (
    <nav className="nav" aria-label="Main">
      {groups.map((g, gi) => (
        <div key={gi} className="nav-group" role="group" aria-label={g.label}>
          {g.label && (
            <div className="nav-heading" aria-hidden="true">
              {g.label}
            </div>
          )}
          {g.items.map((i) => (
            <Link
              key={i.href}
              href={i.href}
              aria-current={i.active ? "page" : undefined}
              data-tip={i.label}
              style={{ "--n": n++ } as CSSProperties}
            >
              <span className="nav-ic" aria-hidden="true">
                {i.icon}
              </span>
              <span className="nav-label">{i.label}</span>
            </Link>
          ))}
        </div>
      ))}
    </nav>
  );
}
