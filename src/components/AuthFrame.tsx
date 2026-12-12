import Link from "next/link";
import { BrandMark } from "@/components/BrandMark";
import { Mascot } from "@/components/onboarding/Mascot";

export function AuthFrame({
  children,
  about = false,
  foot,
  wide = false,
  aside,
}: {
  children: React.ReactNode;
  about?: boolean;
  foot?: React.ReactNode;
  wide?: boolean;
  /** A panel beside the card on wide screens (below it on phones). Makes the page a two-column layout. */
  aside?: React.ReactNode;
}) {
  return (
    <main className={`auth${wide ? " auth-wide" : ""}${aside ? " auth-split" : ""}`}>
      {aside && <aside className="auth-aside">{aside}</aside>}
      <div className="auth-col">
        <div className="auth-brand">
          <Link className="brand" href="/">
            <BrandMark />
            OxynCRM
          </Link>
          {about && (
            <p>
              A shared lead list, follow-up reminders and a weekly league for
              teams who email from Gmail.
            </p>
          )}
        </div>
        <div className="card auth-card">{children}</div>
        {foot && <div className="auth-foot">{foot}</div>}
      </div>
    </main>
  );
}

export function AuthHead({
  title,
  children,
  mascot = false,
  mood = "happy",
}: {
  title: React.ReactNode;
  children?: React.ReactNode;
  mascot?: boolean;
  mood?: "happy" | "sad";
}) {
  return (
    <div className={`auth-head${mascot ? " auth-head-m" : ""}`}>
      <h1>{title}</h1>
      {children && <p className="muted">{children}</p>}
    </div>
  );
}
