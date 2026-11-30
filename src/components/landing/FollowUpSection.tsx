import { BRAND } from "./content";
import { BrandMark } from "@/components/BrandMark";
import { ExampleNote } from "./MockParts";

const DUE = [
  { who: "Hana Tanaka", subject: "Quick intro from Northwind", due: "due today" },
  { who: "Jonas Vargas", subject: "Workshop invitation", due: "1 day late" },
];

/** The same shape as the real message: a title, then each person with what is due (see src/lib/slack.ts). */
const MORNING = [
  {
    who: "Maya",
    items: [
      { lead: "Hana Tanaka", subject: "Quick intro from Northwind", due: "due today" },
      { lead: "Jonas Vargas", subject: "Workshop invitation", due: "1 day late" },
    ],
  },
  { who: "Daniel", items: [{ lead: "Lucia Petrov", subject: "Next steps for the website", due: "due today" }] },
];

/**
 * The app's "Follow-ups due" card from the home page. It plays one small story on a loop, in CSS only
 * (landing-motion.css): the first follow-up is pressed, its label turns to Done and the count drops to 1.
 * The second of each pair of words only shows while that plays.
 */
function DueCard() {
  return (
    <div className="ld-appcard ld-due" aria-hidden="true">
      <div className="ld-due-head">
        <b>Follow-ups due</b>
        <span className="ld-due-count">
          <span className="ld-swap">
            <i>2</i>
            <i>1</i>
          </span>
        </span>
      </div>
      <ul>
        {DUE.map((d, i) => (
          <li key={d.who} className={i === 0 ? "ld-due-first" : undefined}>
            <span className="ld-due-top">
              <span className="ld-due-who">
                <b>{d.who}</b>
                <span>{d.subject}</span>
              </span>
              <span className="ld-due-when">
                {i === 0 ? (
                  <span className="ld-swap">
                    <i>{d.due}</i>
                    <i className="ld-swap-done">Done</i>
                  </span>
                ) : (
                  d.due
                )}
              </span>
            </span>
            <span className="ld-due-acts">
              <span className="a-btn a-btn-sm ld-fakebtn">Follow up</span>
              <span className="ld-due-quiet">
                Snooze <u>1 day</u> <u>3 days</u>
              </span>
              <u className="ld-due-quiet">Done</u>
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}

/** The morning list as it arrives in a Slack channel. */
function SlackNote() {
  return (
    <div className="ld-slack" aria-hidden="true">
      <span className="ld-slack-av">
        <BrandMark />
      </span>
      <div className="ld-slack-main">
        <p className="ld-slack-from">
          <b>{BRAND}</b>
          <span className="ld-slack-app">App</span>
          <span>9:00</span>
        </p>
        <p className="ld-slack-title">Follow-ups for today · Monday 30 November</p>
        {MORNING.map((m) => (
          <div key={m.who} className="ld-slack-group">
            <p>
              <b>{m.who}</b> · {m.items.length} due
            </p>
            <ul>
              {m.items.map((it) => (
                <li key={it.lead}>
                  {it.lead} <span>· {it.subject} · {it.due} ·</span> <u>Open</u>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>
    </div>
  );
}

/** Follow-ups: the picture on the left this time, the sentence on the right. */
export function FollowUpSection() {
  return (
    <section id="follow-ups" className="ld-section" aria-labelledby="follow-title">
      <div className="ld-wrap ld-follow-in">
        <figure className="ld-follow-fig">
          <div className="ld-well ld-well-follow">
            <DueCard />
            <SlackNote />
          </div>
          <figcaption>
            <ExampleNote />
          </figcaption>
        </figure>
        <div className="ld-follow-copy">
          <h2 id="follow-title" className="ld-h2">
            Every morning, a short list of who to write to.
          </h2>
          <p className="ld-lead">
            Set a reminder on any email you send. When it comes due it is waiting on your home page, and the whole team&apos;s
            list arrives in your Slack channel each morning.
          </p>
          <p className="ld-body">Not the right day? Snooze it for 1 day or 3, or mark it done.</p>
        </div>
      </div>
    </section>
  );
}
