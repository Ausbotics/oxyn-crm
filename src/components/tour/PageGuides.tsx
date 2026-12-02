"use client";

import type { ReactNode } from "react";

import { useLeadTools } from "@/components/leads/tools-context";
import { GuideButton } from "@/components/tour/GuideButton";
import { usePageTour } from "@/components/tour/usePageTour";
import { adminOverview, orgsGuide, usersGuide, type AdminPage } from "@/lib/tours/admin";
import { emailOverview, followUpOnEmailGuide, sendGuide, shareEmailGuide, undoDeleteGuide, type EmailFlags } from "@/lib/tours/email";
import { findEmailGuide, followUpGuide, homeOverview, teammateGuide, logFirstEmailGuide, type HomeFlags } from "@/lib/tours/home";
import { insightsOverview, readInsightsGuide, shareReportGuide, teamInsightsGuide, type InsightsFlags } from "@/lib/tours/insights";
import { climbGuide, leaderboardOverview, shareBoardGuide, type LeaderboardFlags } from "@/lib/tours/leaderboard";
import { addLeadGuide, emailLeadGuide, findLeadsGuide, importLeadsGuide, leadsAdminGuide, leadsOverview, shareLeadGuide, type LeadsFlags } from "@/lib/tours/leads";
import { catchUpGuide, notificationSwitchesGuide, notificationsOverview, type NotificationsFlags } from "@/lib/tours/notifications";
import { levelUpGuide, profileOverview } from "@/lib/tours/profile";
import { appearanceGuide, followUpSettingsGuide, replayGuidesGuide, settingsOverview, turnNotificationsGuide, type SettingsFlags } from "@/lib/tours/settings";
import { sharesOverview, stopSharingGuide, type SharesFlags } from "@/lib/tours/shares";
import { activityGuide, changeRoleGuide, inviteGuide, orgSettingsGuide, pauseGuide, resetLinkGuide, slackGuide, teamOverview, type TeamFlags } from "@/lib/tours/team";

/**
 * One small component per page: it builds that page's steps from the same flags the page already worked out,
 * starts the overview once, and shows the Guide button. The words live in src/lib/tours/<page>.ts.
 */

export function HomeGuide({ seen, ...f }: { seen: boolean } & HomeFlags) {
  const tour = usePageTour("home", homeOverview(f), { seen });
  return (
    <GuideButton
      tour={tour}
      guides={[
        ...(f.self ? [{ label: "Log your first email", steps: logFirstEmailGuide(f) }] : []),
        ...(f.self ? [{ label: "Follow up on an email", steps: followUpGuide(f) }] : []),
        ...(f.hasEmails ? [{ label: "Find an email", steps: findEmailGuide() }] : []),
        ...(f.picker ? [{ label: "See a teammate's results", steps: teammateGuide() }] : []),
      ]}
    />
  );
}

export function EmailGuide({ seen, ...f }: { seen: boolean } & EmailFlags) {
  const tour = usePageTour("email-detail", emailOverview(f), { seen });
  return (
    <GuideButton
      tour={tour}
      guides={[
        ...(!f.readOnly && !f.sent ? [{ label: "Send this email", steps: sendGuide() }] : []),
        ...(!f.readOnly && f.sent && f.mine ? [{ label: "Follow up on this email", steps: followUpOnEmailGuide() }] : []),
        ...(!f.readOnly ? [{ label: "Share these results", steps: shareEmailGuide() }] : []),
        ...(!f.readOnly ? [{ label: f.sent ? "Mark as not sent or delete" : "Delete this email", steps: undoDeleteGuide(f) }] : []),
      ]}
    />
  );
}

/** Must sit inside the Leads page's tools (it opens the Add and Import pop-ups through them). */
/** The Leads page's "⋯" menu: Import CSV and any extra actions (admins: export, delete), then the guides. */
export function LeadsGuide({ seen, actions, ...f }: { seen: boolean; actions?: ReactNode } & LeadsFlags) {
  const tools = useLeadTools();
  const tour = usePageTour("leads", leadsOverview(f), { seen });
  return (
    <GuideButton
      tour={tour}
      actions={
        <>
          <button type="button" role="menuitem" onClick={() => tools?.open("import")}>
            Import CSV
          </button>
          {actions}
        </>
      }
      guides={[
        { label: "Add a lead", steps: addLeadGuide(tools, f) },
        { label: "Import leads from a CSV", steps: importLeadsGuide(tools, f) },
        ...(!f.fresh ? [{ label: "Email a lead", steps: emailLeadGuide() }] : []),
        ...(!f.fresh ? [{ label: "Find the right leads", steps: findLeadsGuide(f) }] : []),
        ...(!f.fresh ? [{ label: "Share a lead", steps: shareLeadGuide() }] : []),
        ...(f.admin && !f.fresh ? [{ label: "Unlock, export or delete leads", steps: leadsAdminGuide() }] : []),
      ]}
    />
  );
}

export function InsightsGuide({ seen, ...f }: { seen: boolean } & InsightsFlags) {
  const tour = usePageTour("insights", insightsOverview(f), { seen });
  return (
    <GuideButton
      tour={tour}
      guides={[
        ...(!f.empty ? [{ label: "Read the numbers", steps: readInsightsGuide(f) }] : []),
        ...(f.team ? [{ label: "Look at a teammate or everyone", steps: teamInsightsGuide() }] : []),
        ...(f.share ? [{ label: "Share this report", steps: shareReportGuide() }] : []),
      ]}
    />
  );
}

export function LeaderboardGuide({ seen, ...f }: { seen: boolean } & LeaderboardFlags) {
  const tour = usePageTour("leaderboard", leaderboardOverview(f), { seen });
  return (
    <GuideButton
      tour={tour}
      guides={[
        ...(!f.fresh ? [{ label: "Climb the leaderboard", steps: climbGuide() }] : []),
        { label: "Share the leaderboard", steps: shareBoardGuide() },
      ]}
    />
  );
}

export function ProfileGuide({ seen }: { seen: boolean }) {
  const tour = usePageTour("profile", profileOverview(), { seen });
  return <GuideButton tour={tour} guides={[{ label: "Level up", steps: levelUpGuide() }]} />;
}

export function SharesGuide({ seen, ...f }: { seen: boolean } & SharesFlags) {
  const tour = usePageTour("shares", sharesOverview(f), { seen });
  return <GuideButton tour={tour} guides={f.tab === "by" ? [{ label: "Stop sharing something", steps: stopSharingGuide() }] : []} />;
}

export function NotificationsGuide({ seen, ...f }: { seen: boolean } & NotificationsFlags) {
  const tour = usePageTour("notifications", notificationsOverview(f), { seen });
  return (
    <GuideButton
      tour={tour}
      guides={[
        ...(f.hasAny ? [{ label: "Catch up on what is new", steps: catchUpGuide() }] : []),
        { label: "Turn notifications on or off", steps: notificationSwitchesGuide() },
      ]}
    />
  );
}

export function SettingsGuide({ seen, ...f }: { seen: boolean } & SettingsFlags) {
  const tour = usePageTour("settings", settingsOverview(f), { seen });
  return (
    <GuideButton
      tour={tour}
      guides={[
        { label: "Turn notifications on or off", steps: turnNotificationsGuide() },
        { label: "Set follow-up reminders and a daily goal", steps: followUpSettingsGuide() },
        { label: "Light or dark", steps: appearanceGuide() },
        { label: "Show page guides again", steps: replayGuidesGuide() },
      ]}
    />
  );
}

/** Team is for owners and admins only, so every step here is for them. `owner` adds what only an owner can do. */
export function TeamGuide({ seen, ...f }: { seen: boolean } & TeamFlags) {
  const tour = usePageTour("team", teamOverview(f), { seen });
  return (
    <GuideButton
      tour={tour}
      guides={[
        { label: "Invite a teammate", steps: inviteGuide(f) },
        { label: "Change someone's role", steps: changeRoleGuide(f) },
        { label: "Make a password reset link", steps: resetLinkGuide() },
        { label: "Pause or remove someone", steps: pauseGuide() },
        { label: "Connect Slack", steps: slackGuide() },
        { label: "Set the name and time zone", steps: orgSettingsGuide() },
        { label: "Read the activity log", steps: activityGuide() },
      ]}
    />
  );
}

/** The platform console (super admin only). Only the overview starts by itself; the lists have a Guide button. */
export function AdminGuide({ seen, page }: { seen: boolean; page: AdminPage }) {
  const overview = page === "home" ? adminOverview() : page === "orgs" ? orgsGuide() : usersGuide();
  const tour = usePageTour("admin", overview, { seen: page === "home" ? seen : true });
  return <GuideButton tour={tour} />;
}
