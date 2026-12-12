"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const ITEMS = [
  { href: "/admin", label: "Overview" },
  { href: "/admin/organizations", label: "Organizations" },
  { href: "/admin/users", label: "People" },
  { href: "/admin/activity", label: "Activity" },
];

export function AdminNav() {
  const path = usePathname();
  return (
    <nav
      className="segmented adm-nav"
      aria-label="Platform sections"
      data-tour="admin-nav"
    >
      {ITEMS.map((i) => {
        const on =
          i.href === "/admin" ? path === "/admin" : path.startsWith(i.href);
        return (
          <Link
            key={i.href}
            href={i.href}
            aria-current={on ? "true" : undefined}
          >
            {i.label}
          </Link>
        );
      })}
    </nav>
  );
}
