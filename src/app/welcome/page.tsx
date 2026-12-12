import fs from "node:fs";
import path from "node:path";
import type { Metadata } from "next";
import { headers } from "next/headers";
import { Bricolage_Grotesque, Geist } from "next/font/google";
import { Closing } from "@/components/landing/Closing";
import { FAQ } from "@/components/landing/content";
import { Faq } from "@/components/landing/Faq";
import { FollowUpSection } from "@/components/landing/FollowUpSection";
import { Hero } from "@/components/landing/Hero";
import type { HeroMedia } from "@/components/landing/HeroVideo";
import { IntegrationsSection } from "@/components/landing/IntegrationsSection";
import { KitSection } from "@/components/landing/KitSection";
import { LandingFooter } from "@/components/landing/LandingFooter";
import { LandingHeader } from "@/components/landing/LandingHeader";
import { LeadsSection } from "@/components/landing/LeadsSection";
import { LeagueSection } from "@/components/landing/LeagueSection";
import { PricingSection } from "@/components/landing/PricingSection";
import "../styles/landing.css";
import "../styles/landing-motion.css";

import { env } from "@/env";
const bricolage = Bricolage_Grotesque({
  subsets: ["latin"],
  variable: "--font-bricolage",
  display: "swap",
  axes: ["opsz", "wdth"],
});
const geist = Geist({
  subsets: ["latin"],
  variable: "--font-geist",
  display: "swap",
});

const TITLE = "OxynCRM: one place for your team's outreach from Gmail";
const DESCRIPTION =
  "One shared lead list, a follow-up list every morning and a friendly weekly league for teams who send outreach from their own Gmail. OxynCRM never sends email for you.";

export const metadata: Metadata = {
  title: TITLE,
  description: DESCRIPTION,
  robots: { index: true, follow: true },
  ...(env.appUrl ? { metadataBase: new URL(env.appUrl) } : {}),
  alternates: { canonical: "/" },
  openGraph: {
    type: "website",
    siteName: "OxynCRM",
    title: TITLE,
    description: DESCRIPTION,
    url: "/",
  },
  twitter: {
    card: "summary_large_image",
    title: TITLE,
    description: DESCRIPTION,
  },
};

function heroMedia(): HeroMedia {
  const has = (f: string) =>
    fs.existsSync(path.join(process.cwd(), "public", "landing", f));
  return {
    mp4: has("hero-demo.mp4"),
    webm: has("hero-demo.webm"),
    poster: has("hero-poster.png"),
  };
}

function faqJsonLd(): string {
  return JSON.stringify({
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: FAQ.map((f) => ({
      "@type": "Question",
      name: f.q,
      acceptedAnswer: { "@type": "Answer", text: f.a },
    })),
  }).replace(/</g, "\\u003c");
}

export default async function WelcomePage() {
  const nonce = (await headers()).get("x-nonce") ?? undefined;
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
        <IntegrationsSection />
        <PricingSection />
        <Faq />
        <Closing />
      </main>
      <LandingFooter />
      <script
        type="application/ld+json"
        nonce={nonce}
        dangerouslySetInnerHTML={{ __html: faqJsonLd() }}
      />
    </div>
  );
}
