"use client";

import Link from "next/link";
import { IconCreditCard, IconLogout, IconSettings, IconShieldLock, IconUser } from "@tabler/icons-react";
import { LeagueBadge } from "@/components/league/LeagueBadge";
import { leagueFor } from "@/lib/game";
import { hueStyle, prizeFor } from "@/components/game/LevelPrize";
import type { Level } from "@/lib/game";
import { useEffect, useId, useRef, useState } from "react";
import { logout } from "@/app/session-actions";
import { hasConsentClient } from "@/lib/client/consent";
import { THEME_COOKIE, THEME_OPTIONS, type Theme } from "@/lib/theme";
import { Avatar } from "./ui";
import { SubmitButton } from "./SubmitButton";

export type MenuLevel = Level;

const ic = { size: 17, stroke: 1.7, "aria-hidden": true } as const;

export function UserMenu({
  name,
  email,
  admin,
  theme: startTheme,
  level,
  superAdmin = false,
}: {
  name: string;
  email: string;
  admin: boolean;
  theme: Theme;
  level: MenuLevel;
  superAdmin?: boolean;
}) {
  const ref = useRef<HTMLDetailsElement>(null);
  const labelId = useId();
  const [theme, setThemeState] = useState<Theme>(startTheme);

  const pickTheme = (next: Theme) => {
    setThemeState(next);
    const root = document.documentElement;
    if (next === "system") root.removeAttribute("data-theme");
    else root.setAttribute("data-theme", next);
    if (!hasConsentClient("preferences")) return;
    const secure = window.location.protocol === "https:" ? "; secure" : "";
    document.cookie =
      next === "system"
        ? `${THEME_COOKIE}=; path=/; max-age=0; samesite=lax${secure}`
        : `${THEME_COOKIE}=${next}; path=/; max-age=31536000; samesite=lax${secure}`;
  };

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

  const pctDone = Math.round(level.progress * 100);
  const prize = prizeFor(level.level);
  const league = leagueFor(level.level);
  const goal = league.nextName ?? "the next milestone";
  const toGo = `${level.toGo.toLocaleString("en-US")} ${level.toGo === 1 ? "point" : "points"}`;
  const close = () => {
    if (ref.current) ref.current.open = false;
  };

  return (
    <details ref={ref} className="user-menu" style={hueStyle(prize.hue)}>
      <summary aria-label={`${name}, ${league.name}: your league, appearance and sign out`}>
        <Avatar name={name} admin={admin} />
        <span className="who-me">
          <span className="name">{name}</span>
          <span className="lvl num">
            <LeagueBadge level={level.level} size={22} showTier={false} decorative />
            <span className="lvl-text">
              {league.name} · {level.toGo.toLocaleString("en-US")} to go
            </span>
          </span>
          <span className="game-bar side-lvl-bar" aria-hidden="true">
            <span style={{ width: `${pctDone}%` }} />
          </span>
        </span>
        <span className="me-prize">
          <LeagueBadge level={level.level} size={22} showTier={false} decorative />
        </span>
        <svg className="chev" viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M7 14l5-5 5 5" />
        </svg>
      </summary>
      <div className="user-pop">
        <div className="pop-who">
          <b>{name}</b>
          <span>{email}</span>
        </div>
        <Link href="/profile" className="pop-game" onClick={close}>
          <span className="pop-game-top">
            <LeagueBadge level={level.level} size={24} showTier={false} decorative />
            <b>{league.name}</b>
            <span className="pop-game-sub num">{level.toGo.toLocaleString("en-US")} to go</span>
          </span>
          <span
            className="pop-line"
            role="progressbar"
            aria-label={`Progress from ${league.name} to ${goal}`}
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={Math.floor(level.progress * 100)}
            aria-valuetext={`${toGo} to ${goal}`}
          >
            <span className="lv-track">{level.progress > 0 && <span className="lv-fill" style={{ width: `${(level.progress * 100).toFixed(2)}%` }} />}</span>
          </span>
        </Link>
        <hr />
        <Link href="/profile" className="pop-item" onClick={close}>
          <IconUser {...ic} />
          Profile
        </Link>
        <Link href="/settings" className="pop-item" onClick={close}>
          <IconSettings {...ic} />
          Settings
        </Link>
        {admin && (
          <Link href="/billing" className="pop-item" onClick={close}>
            <IconCreditCard {...ic} />
            Billing
          </Link>
        )}
        {superAdmin && (
          <Link href="/admin" className="pop-item" onClick={close}>
            <IconShieldLock {...ic} />
            Platform admin
          </Link>
        )}
        <hr />
        <div className="pop-row">
          <span className="pop-label" id={labelId}>
            Appearance
          </span>
          <div className="segmented theme-toggle" role="group" aria-labelledby={labelId}>
            {THEME_OPTIONS.map((o) => (
              <button key={o.value} type="button" aria-pressed={theme === o.value} onClick={() => pickTheme(o.value)}>
                {o.label}
              </button>
            ))}
          </div>
        </div>
        <hr />
        <form action={logout}>
          <SubmitButton className="pop-item" pendingText="Signing out…">
            <IconLogout {...ic} />
            Sign out
          </SubmitButton>
        </form>
      </div>
    </details>
  );
}
