"use client";

import Link from "next/link";
import { useEffect, useRef } from "react";

/**
 * The small-screen menu: a <details> that lists the page's parts and Sign in. It works without scripts;
 * with them, it also closes when a link is picked, when Escape is pressed or when you tap outside it.
 */
export function LandingMenu({ links }: { links: readonly { href: string; label: string }[] }) {
  const ref = useRef<HTMLDetailsElement>(null);

  useEffect(() => {
    const close = (e: Event) => {
      const d = ref.current;
      if (!d?.open) return;
      if (e instanceof KeyboardEvent) {
        if (e.key !== "Escape") return;
        d.open = false;
        d.querySelector("summary")?.focus();
        return;
      }
      if (!d.contains(e.target as Node)) d.open = false;
    };
    document.addEventListener("keydown", close);
    document.addEventListener("pointerdown", close);
    return () => {
      document.removeEventListener("keydown", close);
      document.removeEventListener("pointerdown", close);
    };
  }, []);

  const done = () => {
    if (ref.current) ref.current.open = false;
  };

  return (
    <details ref={ref} className="ld-menu">
      <summary aria-label="Menu">
        <span className="ld-burger" aria-hidden="true">
          <i />
          <i />
          <i />
        </span>
      </summary>
      <nav className="ld-menu-pop" aria-label="Sections">
        {links.map((l) => (
          <a key={l.href} href={l.href} onClick={done}>
            {l.label}
          </a>
        ))}
        <hr />
        <Link href="/login" onClick={done}>
          Sign in
        </Link>
      </nav>
    </details>
  );
}
