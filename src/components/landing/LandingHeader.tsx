import Link from "next/link";
import { BrandMark } from "@/components/BrandMark";
import { NAV_LINKS, WORDMARK } from "./content";
import { LandingMenu } from "./LandingMenu";

/**
 * The sticky top bar: the mark and name, four links into the page, Sign in and Start your organization
 * (shortened to Start on a phone, where the full button is right below it in the hero).
 * On smaller screens the links fold into a menu (LandingMenu).
 */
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
