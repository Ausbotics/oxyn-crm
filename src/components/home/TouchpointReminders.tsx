import { finishTouchpointReminder, snoozeTouchpointReminder } from "@/app/lead-actions";
import { SubmitButton } from "@/components/SubmitButton";
import { CHANNEL_LABEL, type DueTouchpoint } from "@/lib/interactions";

/** Reminders you set on a LinkedIn message, call or chat that have come due. */
export function TouchpointReminders({ items }: { items: DueTouchpoint[] }) {
  if (items.length === 0) return null;
  return (
    <section className="a-card a-card-pad h-trend-card" aria-labelledby="tp-title">
      <div className="a-card-head">
        <h3 id="tp-title" className="a-title a-title-md">
          Chats to get back to
        </h3>
        <span className="a-cap a-muted-text">{items.length} due</span>
      </div>
      <ul className="tp-list">
        {items.slice(0, 8).map((t) => (
          <li key={t.id}>
            <div>
              <strong>{t.name || t.email}</strong>
              <span className="small muted">
                {" "}
                · {CHANNEL_LABEL[t.channel]}: {t.note.length > 70 ? `${t.note.slice(0, 69)}…` : t.note}
              </span>
            </div>
            <div className="fu-actions">
              <form action={snoozeTouchpointReminder.bind(null, t.id, 1)}>
                <SubmitButton className="a-btn a-btn-sm a-btn-ghost" pendingText="…">
                  Snooze 1 day
                </SubmitButton>
              </form>
              <form action={finishTouchpointReminder.bind(null, t.id)}>
                <SubmitButton className="a-btn a-btn-sm a-c-green" pendingText="…">
                  Done
                </SubmitButton>
              </form>
            </div>
          </li>
        ))}
      </ul>
    </section>
  );
}
