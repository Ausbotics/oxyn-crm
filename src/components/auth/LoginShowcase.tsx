/** The right-hand panels on the sign-in and sign-up pages: a plain, cropped view of the follow-up
 *  list, drawn with the app's own look, so people see the product. Sample data; the crop is decorative. */

const ROWS = [
  { name: "Priya Raman", company: "Northwind Labs", step: "Second follow-up", due: "Today", now: true },
  { name: "Marco Bellini", company: "Fieldstone Co.", step: "Replied, send pricing", due: "Today", now: true },
  { name: "Hana Sato", company: "Bluepeak Studio", step: "First follow-up", due: "Thu 18", now: false },
  { name: "Owen Clarke", company: "Larkspur Health", step: "Intro email", due: "Fri 19", now: false },
  { name: "Leah Novak", company: "Quarry & Vale", step: "First follow-up", due: "Mon 22", now: false },
  { name: "Tomás Ortega", company: "Brightline Freight", step: "Second follow-up", due: "Tue 23", now: false },
  { name: "Grace Whitfield", company: "Ember & Oak", step: "Intro email", due: "Wed 24", now: false },
  { name: "Arjun Mehra", company: "Halcyon Systems", step: "First follow-up", due: "Thu 25", now: false },
  { name: "Sofia Lindqvist", company: "Nordvik Supply", step: "Second follow-up", due: "Mon 29", now: false },
] as const;

function ProductCrop() {
  return (
    <div className="ls-window" aria-hidden="true">
      <div className="ls-bar">
        <span className="ls-bar-title">Follow-ups</span>
        <span className="ls-bar-count">2 due today</span>
      </div>
      <div className="ls-table">
        <div className="ls-tr ls-th">
          <span>Lead</span>
          <span>Next step</span>
          <span>Due</span>
        </div>
        {ROWS.map((r) => (
          <div key={r.name} className="ls-tr">
            <span className="ls-lead">
              <b>{r.name}</b>
              <span>{r.company}</span>
            </span>
            <span className="ls-step">{r.step}</span>
            <span className={r.now ? "ls-due ls-due-now" : "ls-due"}>{r.due}</span>
          </div>
        ))}
      </div>
    </div>
  );
}

export function LoginShowcase() {
  return (
    <div className="ls">
      <ProductCrop />
      <p className="ls-caption" aria-hidden="true">
        Your follow-ups, replies and league, where you left them.
      </p>
    </div>
  );
}

/** Sign-up: what happens after the form, in three plain steps, above the same product crop. */
export function SignupShowcase() {
  return (
    <div className="ls ls-signup">
      <div className="ls-next">
        <h2>What happens next</h2>
        <ol>
          <li>
            <b>Make your account and name your organization.</b>
            <span>This form. It takes about a minute.</span>
          </li>
          <li>
            <b>Invite your team.</b>
            <span>From the Team page, by email or with a link.</span>
          </li>
          <li>
            <b>Log your first email.</b>
            <span>Follow-ups and the weekly league start from there.</span>
          </li>
        </ol>
      </div>
      <ProductCrop />
    </div>
  );
}
