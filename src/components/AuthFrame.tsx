import Link from "next/link";
import { BrandMark } from "@/components/BrandMark";
import { Mascot } from "@/components/onboarding/Mascot";

export function AuthFrame({
  children,
  about = false,
  foot,
  wide = false,
}: {
  children: React.ReactNode;
  about?: boolean;
  foot?: React.ReactNode;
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
