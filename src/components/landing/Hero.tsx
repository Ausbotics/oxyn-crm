import Link from "next/link";
import { HeroDither } from "./HeroDither";
import { HeroVideo, type HeroMedia } from "./HeroVideo";

/**
 * The first screen. The headline names the three things the product is, in plain type:
 * the lead list, the follow-ups and the league. Beside it, one line on what that adds up
 * to and the one action. The recording of the app starts straight under it, inside the first screen.
 */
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
