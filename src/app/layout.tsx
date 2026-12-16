import type { Metadata, Viewport } from "next";
import { cookies } from "next/headers";
import { ConsentBanner } from "@/components/consent/ConsentBanner";
import { CONSENT_COOKIE, CONSENT_SNOOZE_COOKIE, parseConsent } from "@/lib/consent";
import { THEME_COOKIE, themeFrom } from "@/lib/theme";
import "./globals.css";
import "./charts.css";
import "./styles/shell.css";
import "./styles/auth.css";
import "./styles/modal.css";
import "./styles/results.css";
import "./styles/home-trends.css";
import "./styles/insights.css";
import "./styles/email.css";
import "./styles/team.css";
import "./styles/account.css";
import "./styles/game.css";
import "./styles/game-level.css";
import "./styles/game-stamps.css";
import "./styles/game-board.css";
import "./styles/game-vivid.css";
import "./polish.css";
import "./styles/play.css";
import "./styles/arcade.css";
import "./styles/select.css";
import "./styles/celebrate.css";
import "./styles/celebrate-moments.css";
import "./styles/celebrate-small.css";
import "./styles/followups.css";
import "./styles/leagues.css";
import "./styles/live.css";
import "./styles/onboarding.css";
import "./styles/notifications.css";
import "./styles/settings.css";
import "./styles/touch.css";
import "./styles/tour.css";
import "./styles/consent.css";
import "./styles/skeleton.css";
import "./styles/search.css";
import "./styles/record.css";

export const metadata: Metadata = {
  title: "OxynCRM",
  description: "A shared lead list, follow-up reminders and a weekly league for teams who email from Gmail.",
  robots: { index: false, follow: false },
};

export const viewport: Viewport = {
  colorScheme: "light dark",
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#f4f4f4" },
    { media: "(prefers-color-scheme: dark)", color: "#111111" },
  ],
};

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const jar = await cookies();
  const theme = themeFrom(jar.get(THEME_COOKIE)?.value);
  const decided = parseConsent(jar.get(CONSENT_COOKIE)?.value) !== null || jar.has(CONSENT_SNOOZE_COOKIE);
  return (
    <html lang="en" data-theme={theme === "system" ? undefined : theme}>
      <body>
        {children}
        <ConsentBanner decided={decided} />
      </body>
    </html>
  );
}
