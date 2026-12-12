"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import type { CSSProperties, ReactNode } from "react";
import {
  IconBuilding,
  IconChartBar,
  IconCreditCard,
  IconHome,
  IconMail,
  IconSettings,
  IconShare,
  IconShieldLock,
  IconTargetArrow,
  IconTemplate,
  IconTrophy,
  IconUser,
  IconUsers,
} from "@tabler/icons-react";

const ic = { size: 18, stroke: 1.7 } as const;

type Item = { href: string; label: string; icon: ReactNode; active: boolean };
type Group = { label?: string; items: Item[] };

export function Nav({ admin, superAdmin = false }: { admin: boolean; superAdmin?: boolean }) {
  const path = usePathname();
  const groups: Group[] = [
    {
      items: [
        { href: "/", label: "Home", icon: <IconHome {...ic} />, active: path === "/" || path.startsWith("/emails") },
        { href: "/leads", label: "Leads", icon: <IconMail {...ic} />, active: path.startsWith("/leads") },
        { href: "/companies", label: "Companies", icon: <IconBuilding {...ic} />, active: path.startsWith("/companies") },
        { href: "/templates", label: "Templates", icon: <IconTemplate {...ic} />, active: path.startsWith("/templates") },
        { href: "/campaigns", label: "Campaigns", icon: <IconTargetArrow {...ic} />, active: path.startsWith("/campaigns") },
        { href: "/insights", label: "Insights", icon: <IconChartBar {...ic} />, active: path.startsWith("/insights") },
        { href: "/leaderboard", label: "Leaderboard", icon: <IconTrophy {...ic} />, active: path.startsWith("/leaderboard") },
      ],
    },
    {
      label: "Workspace",
      items: [
        { href: "/profile", label: "Profile", icon: <IconUser {...ic} />, active: path === "/profile" },
        ...(admin ? [{ href: "/billing", label: "Billing", icon: <IconCreditCard {...ic} />, active: path.startsWith("/billing") }] : []),
        ...(admin ? [{ href: "/team", label: "Team", icon: <IconUsers {...ic} />, active: path.startsWith("/team") }] : []),
        { href: "/shares", label: "Shared", icon: <IconShare {...ic} />, active: path.startsWith("/shares") },
        { href: "/settings", label: "Settings", icon: <IconSettings {...ic} />, active: path.startsWith("/settings") },
        ...(superAdmin ? [{ href: "/admin", label: "Platform admin", icon: <IconShieldLock {...ic} />, active: path.startsWith("/admin") }] : []),
      ],
    },
  ];
  let n = 1;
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
