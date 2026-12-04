import { cookies } from "next/headers";
import Link from "next/link";
import { redirect } from "next/navigation";
import { BrandMark } from "@/components/BrandMark";
import { getGameState } from "@/components/game/state";
import { LiveCelebrations } from "@/components/live/LiveCelebrations";
import { getLiveState } from "@/components/live/data";
import { MobileNav } from "@/components/MobileNav";
import { Nav } from "@/components/Nav";
import { SideToggle } from "@/components/SideToggle";
import { PlaneIcon } from "@/components/ShellIcons";
import { TrackButton, TrackEmailModal } from "@/components/TrackEmail";
import { UserMenu } from "@/components/UserMenu";
import { membershipsOf, requireUser } from "@/lib/auth";
import { NotificationBell } from "@/components/notifications/NotificationBell";
import { OrgSwitcher } from "@/components/org/OrgSwitcher";
import { ViewingAs } from "@/components/org/ViewingAs";
import { SoundsProvider } from "@/components/sounds/SoundsProvider";
import { THEME_COOKIE, themeFrom } from "@/lib/theme";
import { service } from "@/server/services/base";
import { UserSettingsService } from "@/server/services/user-settings.service";

export const dynamic = "force-dynamic";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const user = await requireUser();
  if (!user.onboardedAt) redirect("/onboarding");
  // The viewer's points and level: one small query, shared with the page through cache().
  // The viewer's sound preference lives on the user row; getViewer does not carry it, so one lookup here.
  const [jar, game, live, memberships, prefsRow] = await Promise.all([
    cookies(),
    getGameState(user.id, user.orgId),
    getLiveState(user.id, user.orgId),
    membershipsOf(user.id),
    service(UserSettingsService).then((s) => s.findUser(user.id)),
  ]);
  const soundsOn = prefsRow?.notifyPrefs.sounds === true;
  const theme = themeFrom(jar.get(THEME_COOKIE)?.value);
  const closed = jar.get("ot_side")?.value === "closed";
  return (
    <div className="shell" data-side={closed ? "closed" : "open"}>
      <MobileNav>
        <UserMenu name={user.name} email={user.email} admin={user.role === "admin"} theme={theme} level={game.level} superAdmin={user.platformRole === "superadmin"} />
      </MobileNav>
      <aside className="side" id="mobile-menu">
        <div className="side-top">
          <Link href="/" className="brand" aria-label="OxynCRM, home">
            <BrandMark />
            <span className="brand-name">OxynCRM</span>
          </Link>
          <NotificationBell userId={user.id} orgId={user.orgId} />
          <SideToggle closed={closed} />
          <button type="button" className="side-close" data-drawer-close aria-label="Close menu">
            <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden="true">
              <path d="M6 6l12 12M18 6L6 18" />
            </svg>
          </button>
        </div>
        <OrgSwitcher current={{ id: user.orgId, name: user.orgName }} memberships={memberships} />
        <TrackButton className="a-btn side-track">
          <PlaneIcon />
          <span className="side-track-label">Log an email</span>
        </TrackButton>
        <Nav admin={user.role === "admin"} superAdmin={user.platformRole === "superadmin"} />
        <div className="side-foot">
          <UserMenu name={user.name} email={user.email} admin={user.role === "admin"} theme={theme} level={game.level} superAdmin={user.platformRole === "superadmin"} />
        </div>
      </aside>
      <main className="main">{children}</main>
      <TrackEmailModal />
      {user.impersonatedBy && <ViewingAs name={user.name} orgName={user.orgName} />}
      <LiveCelebrations userId={user.id} total={game.total} level={game.level} facts={game.facts} times={game.times} live={live} />
      <SoundsProvider enabled={soundsOn} />
    </div>
  );
}
