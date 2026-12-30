import "@/app/styles/todos.css";
import Link from "next/link";
import { cookies } from "next/headers";
import { SettingsForm } from "@/components/onboarding/SettingsForm";
import { AppearanceSection } from "@/components/settings/AppearanceSection";
import { GuidesSection, LeaveOrg } from "@/components/settings/GuidesAndDanger";
import { DeleteMyAccount, DownloadMyData } from "@/components/settings/YourData";
import { NotifyPrefsForm } from "@/components/settings/NotifyPrefsForm";
import { PersonalSlackForm } from "@/components/settings/PersonalSlackForm";
import { ConnectedAgents } from "@/components/settings/ConnectedAgents";
import { ConnectAgent } from "@/components/settings/ConnectAgent";
import { PlanService } from "@/server/plans/plan.service";
import { planNeeded } from "@/server/plans/plans";
import { mcpResource } from "@/server/auth/mcp-oauth";
import { ConnectedAgentService } from "@/server/services/connected-agent.service";
import { ProfileSection } from "@/components/settings/ProfileSection";
import { SettingsTabs } from "@/components/settings/SettingsTabs";
import { ReminderForm } from "@/components/todos/ReminderForm";
import { PageHead } from "@/components/ui";
import { SettingsGuide } from "@/components/tour/PageGuides";
import { requireUser } from "@/lib/auth";
import { THEME_COOKIE, themeFrom } from "@/lib/theme";
import { getSettings } from "@/lib/user-settings";
import { service } from "@/server/services/base";
import { PersonalSlackService } from "@/server/services/personal-slack.service";
import { emailIsSetUp } from "@/server/email/resend";
import { TodoService } from "@/server/services/todo.service";
import { TeamService } from "@/server/services/team.service";
import { UserSettingsService } from "@/server/services/user-settings.service";

export default async function SettingsPage() {
  const me = await requireUser();
  const [settings, user, jar, owners] = await Promise.all([
    getSettings(me.id),
    service(UserSettingsService).then((s) => s.findUser(me.id)),
    cookies(),
    service(TeamService).then((s) => s.countOwners(me.orgId)),
  ]);
  const [slackSet, agents, mcpAllowed, reminder] = await Promise.all([
    service(PersonalSlackService).then((s) => s.isSet({ orgId: me.orgId, userId: me.id })),
    service(ConnectedAgentService).then((s) => s.list(me.id)),
    service(PlanService).then((s) => s.has(me.orgId, "mcp")),
    service(TodoService).then((s) => s.reminder({ orgId: me.orgId, userId: me.id })),
  ]);
  const p = user?.notifyPrefs ?? {};
  const guideSeen = Boolean(user?.seenGuides?.includes("settings"));
  const prefs = { followUps: p.followUps !== false, leads: p.leads !== false, team: p.team !== false, shares: p.shares !== false, sounds: p.sounds === true };

  return (
    <>
      <PageHead title="Settings" sub="Your details, what we tell you about, and how the app looks.">
        <SettingsGuide seen={guideSeen} owner={me.orgRole === "owner"} onlyOwner={me.orgRole === "owner" && owners <= 1} />
      </PageHead>
      <SettingsTabs
        tabs={[
          { id: "profile", label: "Profile", node: <ProfileSection name={me.name} email={me.email} /> },
          { id: "notifications", label: "Notifications", node: <NotifyPrefsForm initial={prefs} /> },
          {
            id: "follow-ups",
            label: "Follow-ups & goals",
            node: (
              <section className="card">
                <div className="card-head"><h2>Follow-ups and daily goal</h2></div>
                <SettingsForm showName={false} initial={{ name: settings.name, followUpAuto: settings.followUpAuto, followUpDays: settings.followUpDays, dailyGoal: settings.dailyGoal }} />
              </section>
            ),
          },
          {
            id: "todo-reminders",
            label: "Todo reminders",
            node: (
              <ReminderForm
                initial={{ enabled: reminder.enabled, every: reminder.every, unit: reminder.unit }}
                nextAt={reminder.nextAt?.toISOString() ?? null}
                email={me.email}
                orgName={me.orgName}
                emailSetUp={emailIsSetUp()}
              />
            ),
          },
          { id: "slack", label: "Slack", node: <PersonalSlackForm orgName={me.orgName} set={slackSet} /> },
          {
            id: "agents",
            label: "Agents",
            node: (
              <>
                <ConnectAgent url={mcpResource()} allowed={mcpAllowed} upgrade={planNeeded("mcp")} manager={me.orgRole !== "member"} />
                <ConnectedAgents agents={agents} />
              </>
            ),
          },
          { id: "appearance", label: "Appearance", node: <AppearanceSection theme={themeFrom(jar.get(THEME_COOKIE)?.value)} /> },
          { id: "help", label: "Help & guides", node: <GuidesSection /> },
          {
            id: "cookies",
            label: "Cookies",
            node: (
              <section className="card">
                <div className="card-head"><h2>Cookies</h2></div>
                <div className="quiet-note">
                  We store one cookie to keep you signed in, plus small remembered settings if you allow them.{" "}
                  <Link href="/cookies">See what is stored and change your choice</Link>
                </div>
              </section>
            ),
          },
          { id: "data", label: "Your data", node: <DownloadMyData /> },
          {
            id: "danger",
            label: "Danger zone",
            node: (
              <>
                <LeaveOrg orgId={me.orgId} orgName={me.orgName} onlyOwner={me.orgRole === "owner" && owners <= 1} />
                <DeleteMyAccount
                  blockedBy={
                    me.platformRole === "superadmin"
                      ? "Platform admin accounts are set up from the server settings and can't be deleted here."
                      : null
                  }
                />
              </>
            ),
          },
        ]}
      />
    </>
  );
}
