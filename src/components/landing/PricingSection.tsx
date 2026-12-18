import Link from "next/link";
import { PLAN_POINTS, PLANS, PRICES, TRIAL_DAYS, type Tier } from "@/server/plans/plans";
import { Ink } from "./Ink";
import { CheckGlyph } from "./Icons";

type Billing = { price: string; per: string; note: string; extra: string };

type Card = {
  key: Tier;
  blurb: string;
  people: string;
  monthly: Billing;
  yearly: Billing;
  cta: string;
  primary: boolean;
  tag: string | null;
  points: string[];
};

const usd = (n: number) => `$${Number.isInteger(n) ? n.toLocaleString("en-US") : n.toFixed(2)}`;

function paid(tier: "team" | "business"): Pick<Card, "monthly" | "yearly"> {
  const p = PRICES[tier];
  return {
    monthly: { price: usd(p.monthly), per: "a month", note: `or ${usd(p.yearly)} a year, 2 months free`, extra: `then ${usd(p.extraUserMonthly)} a month for each extra person` },
    yearly: { price: usd(p.yearly), per: "a year", note: `Works out to ${usd(Math.round((p.yearly / 12) * 100) / 100)} a month`, extra: `then ${usd(p.extraUserYearly)} a year for each extra person` },
  };
}

const FREE: Billing = { price: "$0", per: "forever", note: "No card and no time limit", extra: "Upgrade any time to add more" };

const CARDS: Card[] = [
  {
    key: "free",
    blurb: "For a small team trying it out.",
    people: `Up to ${PLANS.free.includedUsers} people`,
    monthly: FREE,
    yearly: FREE,
    cta: "Start free",
    primary: false,
    tag: null,
    points: [...PLAN_POINTS.free],
  },
  {
    key: "team",
    blurb: "Everything a sales team uses every day.",
    people: `${PLANS.team.includedUsers} people included`,
    ...paid("team"),
    cta: `Try free for ${TRIAL_DAYS} days`,
    primary: true,
    tag: "Best for most teams",
    points: [...PLAN_POINTS.team],
  },
  {
    key: "business",
    blurb: "For managers who run the pipeline.",
    people: `${PLANS.business.includedUsers} people included`,
    ...paid("business"),
    cta: `Try free for ${TRIAL_DAYS} days`,
    primary: false,
    tag: null,
    points: [...PLAN_POINTS.business],
  },
];

/** Both billing periods are in the page; the switch shows one with CSS, so it works without JavaScript. */
function Both({ card, pick }: { card: Card; pick: (b: Billing) => string }) {
  const m = pick(card.monthly);
  const y = pick(card.yearly);
  if (m === y) return <>{m}</>;
  return (
    <>
      <span className="ld-bill-m">{m}</span>
      <span className="ld-bill-y">{y}</span>
    </>
  );
}

export function PricingSection() {
  return (
    <section id="pricing" className="ld-section ld-pricing" aria-labelledby="pricing-title">
      <div className="ld-wrap">
        <div className="ld-pricing-head">
          <Ink name="clients" className="ld-ink-pricing" />
          <h2 id="pricing-title" className="ld-h2">
            One price for the team, not for each email.
          </h2>
          <div className="ld-pricing-side">
            <p className="ld-lead">
              Every new organization gets {TRIAL_DAYS} days of Business free, with no card. After that, pick a plan or keep using Free.
            </p>
            <fieldset className="ld-billing">
              <legend className="sr-only">Show prices</legend>
              <input type="radio" name="ld-billing" id="ld-bill-monthly" defaultChecked />
              <label htmlFor="ld-bill-monthly">Monthly</label>
              <input type="radio" name="ld-billing" id="ld-bill-yearly" />
              <label htmlFor="ld-bill-yearly">
                Yearly <span>2 months free</span>
              </label>
            </fieldset>
          </div>
        </div>

        <ul className="ld-plans">
          {CARDS.map((c) => (
            <li key={c.key} className={c.primary ? "ld-plan ld-plan-pick" : "ld-plan"} aria-labelledby={`plan-${c.key}`}>
              <div className="ld-plan-top">
                <h3 id={`plan-${c.key}`} className="ld-h3">
                  {PLANS[c.key].name}
                </h3>
                {c.tag && <span className="ld-plan-tag">{c.tag}</span>}
              </div>
              <p className="ld-plan-blurb">{c.blurb}</p>
              <div className="ld-plan-cost">
                <p className="ld-plan-price">
                  <b>
                    <Both card={c} pick={(b) => b.price} />
                  </b>
                  <span>
                    <Both card={c} pick={(b) => b.per} />
                  </span>
                </p>
                <p className="ld-plan-note">
                  <Both card={c} pick={(b) => b.note} />
                </p>
              </div>
              <p className="ld-plan-people">
                <b>{c.people}</b>
                <span>
                  <Both card={c} pick={(b) => b.extra} />
                </span>
              </p>
              <Link href="/signup" className={c.primary ? "a-btn ld-btn ld-plan-cta" : "a-btn a-btn-ghost ld-btn ld-plan-cta"}>
                {c.cta}
              </Link>
              <ul className="ld-plan-points" aria-label={`What ${PLANS[c.key].name} includes`}>
                {c.points.map((p) => (
                  <li key={p}>
                    <CheckGlyph />
                    <span>{p}</span>
                  </li>
                ))}
              </ul>
            </li>
          ))}
        </ul>

        <p className="ld-fine ld-pricing-fine">
          Prices are in US dollars, for the whole organization. Sales tax or VAT is added at checkout where it applies. Change your plan or the number of people any time from the Billing page.
        </p>
      </div>
    </section>
  );
}
