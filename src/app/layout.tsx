import type { Metadata, Viewport } from "next";
import { Fredoka, Inter, Instrument_Sans } from "next/font/google";
import { cookies } from "next/headers";
import { ConsentBanner } from "@/components/consent/ConsentBanner";
import { CONSENT_COOKIE, parseConsent } from "@/lib/consent";
import { THEME_COOKIE, themeFrom } from "@/lib/theme";
import "./globals.css";
import "./charts.css";
import "./styles/shell.css";
import "./styles/auth.css";
import "./styles/modal.css";
import "./styles/results.css";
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

const inter = Inter({ subsets: ["latin"], variable: "--font-inter", display: "swap" });
const instrument = Instrument_Sans({ subsets: ["latin"], variable: "--font-instrument", display: "swap" });
/** The game's own type: rounded and friendly, for prizes, points, levels and stamps. */
const fredoka = Fredoka({ subsets: ["latin"], variable: "--font-fredoka", display: "swap" });

export const metadata: Metadata = {
  title: "OxynCRM",
  description: "A shared lead list, follow-up reminders and a weekly league for teams who email from Gmail.",
  robots: { index: false, follow: false },
};

export const viewport: Viewport = {
  colorScheme: "light dark",
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#fafaf8" },
    { media: "(prefers-color-scheme: dark)", color: "#141517" },
  ],
};

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  // Light or dark when the person chose one (Account > Appearance), otherwise the device decides.
  const jar = await cookies();
  const theme = themeFrom(jar.get(THEME_COOKIE)?.value);
  const decided = parseConsent(jar.get(CONSENT_COOKIE)?.value) !== null;
  return (
    <html lang="en" data-theme={theme === "system" ? undefined : theme} className={`${inter.variable} ${instrument.variable} ${fredoka.variable}`}>
      <body>
        {children}
        <ConsentBanner decided={decided} />
      </body>
    </html>
  );
}
