"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import type { ReactNode } from "react";
import { InsightsIcon, LeaderboardIcon, LeadsIcon, ProfileIcon, ResultsIcon, TeamIcon } from "./ShellIcons";
import { PlatformIcon, SettingsIcon, ShareIcon } from "./ShellIconsMore";

type Item = { href: string; label: string; icon: ReactNode; active: boolean };

/** The pages, as words with a small drawing each. The current one is marked in the app's blue. */
export function Nav({ admin, superAdmin = false }: { admin: boolean; superAdmin?: boolean }) {
  const path = usePathname();
  const items: Item[] = [
    { href: "/", label: "Home", icon: <ResultsIcon />, active: path === "/" || path.startsWith("/emails") },
    { href: "/leads", label: "Leads", icon: <LeadsIcon />, active: path.startsWith("/leads") },
    { href: "/insights", label: "Insights", icon: <InsightsIcon />, active: path.startsWith("/insights") },
    { href: "/leaderboard", label: "Leaderboard", icon: <LeaderboardIcon />, active: path.startsWith("/leaderboard") },
    { href: "/profile", label: "Profile", icon: <ProfileIcon />, active: path === "/profile" },
    ...(admin ? [{ href: "/team", label: "Team", icon: <TeamIcon />, active: path.startsWith("/team") }] : []),
    { href: "/shares", label: "Shared", icon: <ShareIcon />, active: path.startsWith("/shares") },
    { href: "/settings", label: "Settings", icon: <SettingsIcon />, active: path.startsWith("/settings") || path === "/account" },
    ...(superAdmin ? [{ href: "/admin", label: "Platform", icon: <PlatformIcon />, active: path.startsWith("/admin") }] : []),
  ];
  return (
    <nav className="nav" aria-label="Main">
      {items.map((i) => (
        <Link key={i.href} href={i.href} aria-current={i.active ? "page" : undefined} data-tip={i.label}>
          <span className="nav-ic" aria-hidden="true">
            {i.icon}
          </span>
          <span className="nav-label a-cap">{i.label}</span>
        </Link>
      ))}
    </nav>
  );
}
