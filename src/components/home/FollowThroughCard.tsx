import { Legend, RankBars, StackBar, pct, type Slice } from "@/components/charts";
import type { FollowThrough } from "@/lib/home-trends";

/**
 * "How far you follow up": of the first emails sent in the last 60 days, how many got a 1st, 2nd and
 * 3rd follow-up, and where the ones without a follow-up stand now. Worked out on the server, so this
 * is a plain component with nothing that depends on the viewer's clock.
 */
export function FollowThroughCard({ data }: { data: FollowThrough }) {
  const { started, followedUp, notYet, days } = data;
  const waiting = notYet.drafted + notYet.due + notYet.upcoming + notYet.closed;
  const slices: Slice[] = [
    { key: "due", label: "Reminder due", value: notYet.due, color: "var(--g-indigo)" },
    { key: "drafted", label: "Written, not sent yet", value: notYet.drafted, color: "var(--g-sky)" },
    { key: "upcoming", label: "Reminder coming up", value: notYet.upcoming, color: "var(--h-ft-upcoming)" },
    { key: "closed", label: "Closed or no reminder", value: notYet.closed, color: "var(--m-waiting)" },
  ];

  return (
    <section className="a-card a-card-pad h-trend-card" aria-labelledby="ft-title">
      <div className="a-card-head">
        <h3 id="ft-title" className="a-title a-title-md">
          How far you follow up
        </h3>
        <span className="a-cap a-muted-text">Last {days} days</span>
      </div>
      <p className="h-trend-sub">
        Each first email you sent in the last {days} days, and how far you followed it up. Replies aren&apos;t recorded here, so a chain that stopped may have been answered.
      </p>
      {started === 0 ? (
        <p className="h-trend-empty">No first emails sent in the last {days} days. Once you send some, you&apos;ll see how many you followed up.</p>
      ) : (
        <>
          <p className="h-ft-lead">
            <b>
              {followedUp[0]} of {started}
            </b>{" "}
            {started === 1 ? "first email" : "first emails"} got at least one follow-up ({pct(followedUp[0], started)}).
          </p>
          <RankBars
            total={started}
            max={started}
            labelWidth={116}
            rows={[
              { label: "First emails", value: started, color: "var(--g-blue)" },
              { label: "1st follow-up", value: followedUp[0], color: "var(--h-ft-1)" },
              { label: "2nd follow-up", value: followedUp[1], color: "var(--h-ft-2)" },
              { label: "3rd or more", value: followedUp[2], color: "var(--h-ft-3)" },
            ]}
          />
          {waiting > 0 ? (
            <div className="h-ft-waiting">
              <p className="h-ft-foot">
                Not followed up yet: <b>{waiting}</b>
              </p>
              <StackBar slices={slices} label="First emails with no follow-up yet" />
              <Legend items={slices.filter((s) => s.value > 0).map((s) => ({ label: s.label, color: s.color, value: s.value }))} />
            </div>
          ) : (
            <p className="h-ft-foot">Every first email got a follow-up.</p>
          )}
        </>
      )}
    </section>
  );
}
