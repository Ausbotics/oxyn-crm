"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import type { CSSProperties, ReactNode } from "react";
import {
  IconAddressBook,
  IconBuilding,
  IconChecklist,
  IconChartBar,
  IconHome,
  IconSettings,
  IconShare,
  IconTargetArrow,
  IconTemplate,
  IconTrophy,
  IconUsers,
} from "@tabler/icons-react";

const ic = { size: 18, stroke: 1.7 } as const;

type Item = { href: string; label: string; icon: ReactNode; active: boolean; count?: string; tip?: string };
type Group = { label?: string; items: Item[] };

function NavLink({ item, n }: { item: Item; n: number }) {
  return (
    <Link href={item.href} aria-current={item.active ? "page" : undefined} data-tip={item.tip ?? item.label} style={{ "--n": n } as CSSProperties}>
      <span className="nav-ic" aria-hidden="true">
        {item.icon}
      </span>
      <span className="nav-label">{item.label}</span>
      {item.count && <span className="nav-count">{item.count}</span>}
    </Link>
  );
}

/**
 * The main links, grouped by job. `bell` is the notifications row: it is fetched on the server, so the layout
 * passes it in and it sits under Home. `due` is how many follow-ups are due now.
 */
export function Nav({ due = 0, dueCapped = false, bell }: { due?: number; dueCapped?: boolean; bell?: ReactNode }) {
  const path = usePathname();
  const dueText = `${due}${dueCapped ? "+" : ""} due`;
  const groups: Group[] = [
    {
      items: [
        { href: "/", label: "Home", icon: <IconHome {...ic} />, active: path === "/" || path.startsWith("/emails") },
        { href: "/todos", label: "Todos", icon: <IconChecklist {...ic} />, active: path.startsWith("/todos") },
      ],
    },
    {
      label: "Outreach",
      items: [
        {
          href: "/leads",
          label: "Leads",
          icon: <IconAddressBook {...ic} />,
          active: path.startsWith("/leads"),
          count: due > 0 ? dueText : undefined,
          tip: due > 0 ? `Leads · ${due}${dueCapped ? "+" : ""} follow-${due === 1 ? "up" : "ups"} due` : undefined,
        },
        { href: "/companies", label: "Companies", icon: <IconBuilding {...ic} />, active: path.startsWith("/companies") },
        { href: "/campaigns", label: "Campaigns", icon: <IconTargetArrow {...ic} />, active: path.startsWith("/campaigns") },
        { href: "/templates", label: "Templates", icon: <IconTemplate {...ic} />, active: path.startsWith("/templates") },
      ],
    },
    {
      label: "Results",
      items: [
        { href: "/insights", label: "Insights", icon: <IconChartBar {...ic} />, active: path.startsWith("/insights") },
        { href: "/leaderboard", label: "Leaderboard", icon: <IconTrophy {...ic} />, active: path.startsWith("/leaderboard") },
        { href: "/shares", label: "Shared links", icon: <IconShare {...ic} />, active: path.startsWith("/shares") },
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
            <NavLink key={i.href} item={i} n={n++} />
          ))}
          {gi === 0 && bell}
        </div>
      ))}
    </nav>
  );
}

/** Workspace links pinned above your name. Profile, Billing and Platform admin are in the user menu. */
export function NavFoot({ admin }: { admin: boolean }) {
  const path = usePathname();
  const items: Item[] = [
    ...(admin ? [{ href: "/team", label: "Team", icon: <IconUsers {...ic} />, active: path.startsWith("/team") }] : []),
    { href: "/settings", label: "Settings", icon: <IconSettings {...ic} />, active: path.startsWith("/settings") },
  ];
  return (
    <nav className="nav nav-foot" aria-label="Workspace">
      <div className="nav-group">
        {items.map((i, k) => (
          <NavLink key={i.href} item={i} n={10 + k} />
        ))}
      </div>
    </nav>
  );
}
