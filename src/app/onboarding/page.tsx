import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { Onboarding } from "@/components/onboarding/Onboarding";
import { requireUser } from "@/lib/auth";
import { THEME_COOKIE, themeFrom } from "@/lib/theme";
import { getSettings } from "@/lib/user-settings";

export const dynamic = "force-dynamic";
export const metadata = { title: "Welcome · OxynCRM" };

export default async function OnboardingPage() {
  const user = await requireUser();
  if (user.onboardedAt) redirect("/");
  const [settings, jar] = await Promise.all([getSettings(user.id), cookies()]);
  const firstName = (settings.name || user.name).trim().split(/\s+/)[0] || "there";
  return (
    <Onboarding
      firstName={firstName}
      theme={themeFrom(jar.get(THEME_COOKIE)?.value)}
      orgName={user.orgName}
      initial={{
        name: settings.name || user.name,
        followUpAuto: settings.followUpAuto,
        followUpDays: settings.followUpDays,
        dailyGoal: settings.dailyGoal,
      }}
    />
  );
}
