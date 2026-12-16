import Link from "next/link";
import { BRAND, NAV_LINKS } from "./content";
import { DitherEdge } from "./DitherEdge";
import "@/app/styles/legal.css";

export function LandingFooter() {
  return (
    <footer className="ld-footer ld-rises">
      <DitherEdge className="ld-edge-footer" phase={2.4} />
      <div className="ld-wrap">
        <div className="ld-footer-top">
          <div className="ld-footer-say">
            <a href="#top" className="ld-footer-mark" aria-label={`${BRAND}, back to the top`}>
              <img src="/brand/oxyn-logo-128.png" srcSet="/brand/oxyn-logo-128.png 1x, /brand/oxyn-logo-256.png 2x" width={64} height={64} alt="" />
            </a>
            <p className="ld-footer-line">
              Write in Gmail.
              <br />
              Keep score here.
            </p>
          </div>

          <nav className="ld-footer-cols" aria-label="Footer">
            <div>
              <h2 className="ld-footer-h">On this page</h2>
              <ul>
                {NAV_LINKS.map((l) => (
                  <li key={l.href}>
                    <a href={l.href}>{l.label}</a>
                  </li>
                ))}
              </ul>
            </div>
            <div>
              <h2 className="ld-footer-h">Get in</h2>
              <ul>
                <li>
                  <Link href="/signup">Start your organization</Link>
                </li>
                <li>
                  <Link href="/login">Sign in</Link>
                </li>
              </ul>
            </div>
            <div>
              <h2 className="ld-footer-h">Plainly</h2>
              <ul className="ld-footer-facts">
                <li>It never sends email for you.</li>
                <li>You keep sending from your own Gmail.</li>
                <li>Each organization sees only its own leads and emails.</li>
              </ul>
            </div>
          </nav>
        </div>

        <div className="ld-footer-base">
          <p>
            © {new Date().getFullYear()} {BRAND}
          </p>
          <nav className="ld-footer-legal" aria-label="Legal">
            <Link href="/privacy" className="ld-footer-link">
              Privacy
            </Link>
            <Link href="/terms" className="ld-footer-link">
              Terms
            </Link>
            <Link href="/dpa" className="ld-footer-link">
              DPA
            </Link>
            <Link href="/subprocessors" className="ld-footer-link">
              Subprocessors
            </Link>
            <Link href="/cookies" className="ld-footer-link">
              Cookies
            </Link>
          </nav>
          <a href="#top" className="ld-footer-up">
            Back to the top
            <svg viewBox="0 0 16 16" width="16" height="16" aria-hidden="true" focusable="false">
              <path d="M8 13V3M3.5 7.5 8 3l4.5 4.5" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          </a>
        </div>
      </div>
    </footer>
  );
}
