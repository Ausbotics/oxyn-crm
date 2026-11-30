import type { CSSProperties, ReactNode } from "react";
import { ExampleNote } from "./MockParts";

/*
 * A corner of the Insights page's "Emails sent each day" chart: one bar for each working day.
 * Made-up numbers; Tuesday is the busiest.
 */
const SENT = [
  { day: "Mon", n: 6 },
  { day: "Tue", n: 9 },
  { day: "Wed", n: 7 },
  { day: "Thu", n: 4 },
  { day: "Fri", n: 5 },
];
const MOST = Math.max(...SENT.map((s) => s.n));

function Days() {
  return (
    <span className="ld-bars" aria-hidden="true">
      <span className="ld-bars-plot">
        {SENT.map((s, i) => (
          <span key={s.day} className={s.n === MOST ? "ld-bar ld-bar-most" : "ld-bar"} style={{ "--i": i } as CSSProperties}>
            <b>{s.n}</b>
            <i style={{ height: s.n * 6 }} />
            <span>{s.day}</span>
          </span>
        ))}
      </span>
      <span className="ld-bars-note">
        Emails sent this week: <b>31</b>
      </span>
    </span>
  );
}

function Expiry() {
  return (
    <span className="ld-expiry" aria-hidden="true">
      <span>Link stops working</span>
      <span className="ld-seg">
        <i>Never</i>
        <i className="ld-seg-on">In 7 days</i>
        <i>In 30 days</i>
      </span>
    </span>
  );
}

function Notice() {
  return (
    <span className="ld-notice" aria-hidden="true">
      <span className="ld-notice-dot" />
      <span>
        <b>2 follow-ups are due today</b>
        <span>Hana Tanaka and Jonas Vargas · 9:00</span>
      </span>
    </span>
  );
}

function Roles() {
  return (
    <span className="ld-roles" aria-hidden="true">
      <span className="ld-role ld-role-owner">Owner</span>
      <span className="ld-role ld-role-admin">Admin</span>
      <span className="ld-role">Member</span>
    </span>
  );
}

const KIT: { name: string; body: string; piece: ReactNode }[] = [
  {
    name: "Insights",
    body: "How many emails went out each day, for you or for the whole team, person by person.",
    piece: <Days />,
  },
  {
    name: "Sharing",
    body: "Send the leaderboard or a 30-day report to anyone as a read-only link that lasts 7 days, 30 days or until you switch it off. Or share with one teammate.",
    piece: <Expiry />,
  },
  {
    name: "Notices",
    body: "A quiet notice inside the app when a follow-up is due, when something changes on your team, or when a teammate shares something with you.",
    piece: <Notice />,
  },
  {
    name: "Organizations",
    body: "Each organization keeps its own emails, leads and league, and nothing crosses between them. Three roles, and people join with an invite link.",
    piece: <Roles />,
  },
];

/** Everything else, as a plain list: the name, one or two sentences, and a small piece of the real thing. */
export function KitSection() {
  return (
    <section id="kit" className="ld-section ld-kit" aria-labelledby="kit-title">
      <div className="ld-wrap">
        <h2 id="kit-title" className="ld-h2">
          Smaller things, done properly.
        </h2>
        <dl className="ld-kit-list">
          {KIT.map((k) => (
            <div key={k.name} className="ld-kit-row">
              <dt className="ld-h3">{k.name}</dt>
              <dd className="ld-kit-body">{k.body}</dd>
              <dd className="ld-kit-piece">{k.piece}</dd>
            </div>
          ))}
        </dl>
        <ExampleNote>The small pieces on the right are examples, with made-up names and numbers.</ExampleNote>
      </div>
    </section>
  );
}
