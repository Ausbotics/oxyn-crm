import Link from "next/link";
import { HeroDither } from "./HeroDither";
import { HeroVideo, type HeroMedia } from "./HeroVideo";

export function Hero({ media }: { media: HeroMedia }) {
  return (
    <section className="ld-hero" aria-labelledby="hero-title">
      <HeroDither />
      <div className="ld-wrap">
        <div className="ld-hero-top">
          <h1 id="hero-title" className="ld-display">
            <span className="ld-line">
              Leads. Follow-ups.
            </span>{" "}
            <span className="ld-line">And a league to keep score.</span>
          </h1>
          <div className="ld-hero-side">
            <p className="ld-lead">One place for your whole team&apos;s outreach from Gmail.</p>
            <div className="ld-actions">
              <Link href="/signup" className="a-btn ld-btn">
                Start your organization
              </Link>
              <Link href="/login" className="ld-textlink">
                Sign in
              </Link>
            </div>
          </div>
        </div>
        <HeroVideo media={media} />
      </div>
    </section>
  );
}
