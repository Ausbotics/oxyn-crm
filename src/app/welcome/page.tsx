import fs from "node:fs";
import path from "node:path";
import type { Metadata } from "next";
import { Bricolage_Grotesque, Geist } from "next/font/google";
import { Closing } from "@/components/landing/Closing";
import { FAQ } from "@/components/landing/content";
import { Faq } from "@/components/landing/Faq";
import { FollowUpSection } from "@/components/landing/FollowUpSection";
import { Hero } from "@/components/landing/Hero";
import type { HeroMedia } from "@/components/landing/HeroVideo";
import { KitSection } from "@/components/landing/KitSection";
import { LandingFooter } from "@/components/landing/LandingFooter";
import { LandingHeader } from "@/components/landing/LandingHeader";
import { LeadsSection } from "@/components/landing/LeadsSection";
import { LeagueSection } from "@/components/landing/LeagueSection";
import "../styles/landing.css";
import "../styles/landing-motion.css";

/*
 * The landing page's own type; the app keeps its own. Bricolage Grotesque for headings and big numbers
 * (with its optical-size and width axes, so large type can be drawn a little narrower), Geist for reading
 * text, buttons, labels and the pictures of the app.
 */
const bricolage = Bricolage_Grotesque({ subsets: ["latin"], variable: "--font-bricolage", display: "swap", axes: ["opsz", "wdth"] });
const geist = Geist({ subsets: ["latin"], variable: "--font-geist", display: "swap" });

const TITLE = "OxynCRM: one place for your team's outreach from Gmail";
const DESCRIPTION =
  "One shared lead list, a follow-up list every morning and a friendly weekly league for teams who send outreach from their own Gmail. OxynCRM never sends email for you.";

export const metadata: Metadata = {
  title: TITLE,
  description: DESCRIPTION,
  // The app's pages are hidden from search engines (root layout); the public landing page is not.
  robots: { index: true, follow: true },
  ...(process.env.APP_URL ? { metadataBase: new URL(process.env.APP_URL) } : {}),
  alternates: { canonical: "/" },
  openGraph: {
    type: "website",
    siteName: "OxynCRM",
    title: TITLE,
    description: DESCRIPTION,
    url: "/",
  },
  twitter: { card: "summary_large_image", title: TITLE, description: DESCRIPTION },
};

/** Which recorded hero files exist in public/landing. Until the demo is recorded, the animated picture shows. */
function heroMedia(): HeroMedia {
  const has = (f: string) => fs.existsSync(path.join(process.cwd(), "public", "landing", f));
  return { mp4: has("hero-demo.mp4"), webm: has("hero-demo.webm"), poster: has("hero-poster.png") };
}

/** The questions as structured data, so search results can show them. */
function faqJsonLd(): string {
  return JSON.stringify({
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: FAQ.map((f) => ({ "@type": "Question", name: f.q, acceptedAnswer: { "@type": "Answer", text: f.a } })),
  }).replace(/</g, "\\u003c");
}

/**
 * The public landing page. Signed-out visitors to "/" see it too (src/middleware.ts rewrites them here).
 * One idea per section: the headline, the lead list, follow-ups, the league, the smaller things,
 * questions, and the close.
 */
export default function WelcomePage() {
  return (
    <div className={`landing ${bricolage.variable} ${geist.variable}`} id="top">
      <a className="ld-skip" href="#main">
        Skip to the content
      </a>
      <LandingHeader />
      <main id="main">
        <Hero media={heroMedia()} />
        <LeadsSection />
        <FollowUpSection />
        <LeagueSection />
        <KitSection />
        <Faq />
        <Closing />
      </main>
      <LandingFooter />
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: faqJsonLd() }} />
    </div>
  );
}
