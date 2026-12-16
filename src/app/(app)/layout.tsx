import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { getGameState } from "@/components/game/state";
import { LiveCelebrations } from "@/components/live/LiveCelebrations";
import { getLiveState } from "@/components/live/data";
import { MobileNav } from "@/components/MobileNav";
import { Nav, NavFoot } from "@/components/Nav";
import { SideGoal } from "@/components/SideGoal";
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
import { userRow } from "@/lib/auth-session";
import { ctxOf, service } from "@/server/services/base";
import { DUE_LIST_LIMIT, FollowUpService } from "@/server/services/follow-up.service";
import { GoalService } from "@/server/services/goal.service";

export const dynamic = "force-dynamic";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const user = await requireUser();
  if (!user.onboardedAt) redirect("/onboarding");
  const ctx = ctxOf(user);
  // The sidebar's two numbers. Neither may break the page, so a failure just leaves the number out.
  const dueCount = async () => (await (await service(FollowUpService)).due(ctx)).length;
  const weeklyGoal = async () => (await service(GoalService)).progress(ctx);
  const [jar, game, live, memberships, prefsRow, due, goal] = await Promise.all([
    cookies(),
    getGameState(user.id, user.orgId),
    getLiveState(user.id, user.orgId),
    membershipsOf(user.id),
    userRow(user.id),
    dueCount().catch(() => 0),
    weeklyGoal().catch(() => null),
  ]);
  const soundsOn = prefsRow?.notifyPrefs.sounds === true;
  const theme = themeFrom(jar.get(THEME_COOKIE)?.value);
  const closed = jar.get("oxyn_side")?.value === "closed";
  return (
    <div className="shell" data-side={closed ? "closed" : "open"}>
      <MobileNav>
        <UserMenu name={user.name} email={user.email} admin={user.role === "admin"} theme={theme} level={game.level} superAdmin={user.platformRole === "superadmin"} />
      </MobileNav>
      <aside className="side" id="mobile-menu">
        <div className="side-top">
          <OrgSwitcher current={{ id: user.orgId, name: user.orgName }} memberships={memberships} />
          <SideToggle closed={closed} />
          <button type="button" className="side-close" data-drawer-close aria-label="Close menu">
            <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden="true">
              <path d="M6 6l12 12M18 6L6 18" />
            </svg>
          </button>
        </div>
        <TrackButton className="a-btn side-track">
          <PlaneIcon />
          <span className="side-track-label">Log an email</span>
        </TrackButton>
        <div className="side-scroll">
          <Nav due={due} dueCapped={due >= DUE_LIST_LIMIT} bell={<NotificationBell userId={user.id} orgId={user.orgId} sounds={soundsOn} />} />
        </div>
        <div className="side-foot">
          {goal && <SideGoal goal={goal} />}
          <NavFoot admin={user.role === "admin"} />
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
