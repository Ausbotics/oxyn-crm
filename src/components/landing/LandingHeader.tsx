import Link from "next/link";
import { BrandMark } from "@/components/BrandMark";
import { NAV_LINKS, WORDMARK } from "./content";
import { LandingMenu } from "./LandingMenu";

export function LandingHeader() {
  return (
    <header className="ld-header">
      <div className="ld-wrap ld-header-in">
        <a href="#top" className="ld-logo" aria-label={`${WORDMARK}, back to the top`}>
          <BrandMark />
          <span>{WORDMARK}</span>
        </a>

        <nav className="ld-nav" aria-label="Sections">
          {NAV_LINKS.map((l) => (
            <a key={l.href} href={l.href}>
              {l.label}
            </a>
          ))}
        </nav>

        <div className="ld-header-cta">
          <Link href="/login" className="ld-signin">
            Sign in
          </Link>
          <Link href="/signup" className="a-btn a-btn-sm" aria-label="Start your organization">
            <span>
              Start<span className="ld-cta-rest"> your organization</span>
            </span>
          </Link>
          <LandingMenu links={NAV_LINKS} />
        </div>
      </div>
    </header>
  );
}
