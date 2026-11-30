import Link from "next/link";
import { BrandMark } from "@/components/BrandMark";
import { Mascot } from "@/components/onboarding/Mascot";

/**
 * The signed-out screens (sign in, sign up, invite, pages that can't be found):
 * the app's name, an optional line saying what it is, then one card.
 */
export function AuthFrame({
  children,
  about = false,
  foot,
  wide = false,
}: {
  children: React.ReactNode;
  about?: boolean;
  foot?: React.ReactNode;
  /** A little more room (the sign-up form). */
  wide?: boolean;
}) {
  return (
    <main className={`auth${wide ? " auth-wide" : ""}`}>
      <div className="auth-col">
        <div className="auth-brand">
          <Link className="brand" href="/">
            <BrandMark />
            OxynCRM
          </Link>
          {about && <p>A shared lead list, follow-up reminders and a weekly league for teams who email from Gmail.</p>}
        </div>
        <div className="card auth-card">{children}</div>
        {foot && <div className="auth-foot">{foot}</div>}
      </div>
    </main>
  );
}

/**
 * The heading of a signed-out card, with one plain line under it.
 * `mascot` puts our little envelope friend on top; `mood` makes it look worried (for "this link doesn't work").
 */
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
      {mascot && (
        <span className={`auth-mascot auth-mascot-${mood}`}>
          <Mascot size={76} />
        </span>
      )}
      <h1>{title}</h1>
      {children && <p className="muted">{children}</p>}
    </div>
  );
}
