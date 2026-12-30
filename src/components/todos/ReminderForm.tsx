"use client";

import Link from "next/link";
import { useActionState, useState, useTransition } from "react";
import { saveTodoReminder, type TodoState } from "@/app/todo-actions";
import { NumberStepper } from "@/components/NumberStepper";
import { Select } from "@/components/Select";
import { SubmitButton } from "@/components/SubmitButton";
import { Notice } from "@/components/ui";
import { When } from "@/components/When";
import { REMINDER_UNITS } from "@/domain/types";
import { REMINDER_MAX, type ReminderPrefs } from "@/lib/todos";

const UNITS = REMINDER_UNITS.map((u) => ({ value: u, label: u[0]!.toUpperCase() + u.slice(1) }));

/** The switch saves by itself. How often has its own Save button, shown only while reminders are on. */
export function ReminderForm({ initial, nextAt, email, orgName, emailSetUp }: { initial: ReminderPrefs; nextAt: string | null; email: string; orgName: string; emailSetUp: boolean }) {
  const [on, setOn] = useState(initial.enabled);
  const [every, setEvery] = useState<number | null>(initial.every);
  const [unit, setUnit] = useState<string>(initial.unit);
  const [flipping, start] = useTransition();
  const [state, action] = useActionState<TodoState, FormData>(async (prev, form) => {
    const r = await saveTodoReminder(prev, form);
    // The switch moved before the save finished; put it back if that failed.
    if (r.error && form.has("flip")) setOn(form.get("enabled") !== "on");
    return r;
  }, {});

  const flip = (next: boolean) => {
    setOn(next);
    const form = new FormData();
    form.set("flip", "1");
    if (next) form.set("enabled", "on");
    form.set("every", String(every ?? initial.every));
    form.set("unit", unit);
    start(() => action(form));
  };

  return (
    <section className="card">
      <div className="card-head">
        <h2>Todo reminders</h2>
        <span className="small faint" role="status" aria-live="polite">
          {flipping ? "Saving…" : state.saved && !state.error ? "Saved" : ""}
        </span>
      </div>
      <div className="card-pad st-form">
        {!emailSetUp && <Notice kind="info">Email isn&apos;t set up on this server yet, so no reminders go out. Your choice is still saved.</Notice>}
        {state.error && <Notice kind="error">{state.error}</Notice>}
        <div className="sw-row td-sw">
          <label htmlFor="td-remind">
            <span className="sw-title">Email me my pending todos</span>
            <span className="sw-sub">
              Your unfinished todos in {orgName}, sent to {email}. Nothing pending means no email.
            </span>
          </label>
          <input id="td-remind" type="checkbox" role="switch" className="sw" checked={on} disabled={flipping} onChange={(e) => flip(e.target.checked)} />
        </div>
        {on && (
          <form action={action} className="st-form">
            <input type="hidden" name="enabled" value="on" />
            <div className="st-group">
              <p className="st-label" id="td-every">
                How often?
              </p>
              <div className="td-every" role="group" aria-labelledby="td-every">
                <span>Every</span>
                <NumberStepper name="every" label="number" defaultValue={every} min={1} max={REMINDER_MAX} onValueChange={setEvery} />
                <Select name="unit" aria-label="Hours, days, weeks or months" className="input td-unit" options={UNITS} value={unit} onChange={setUnit} />
              </div>
              <p className="hint">{unit === "hours" ? "Counted from when you save, day and night." : "Sent in the morning, from 9 am in your organization's time zone."}</p>
              {emailSetUp && initial.enabled && nextAt && (
                <p className="hint">
                  Next email: <When at={nextAt} />
                </p>
              )}
            </div>
            <div className="actions">
              <SubmitButton className="btn btn-primary" pendingText="Saving…" disabled={flipping}>
                Save reminders
              </SubmitButton>
            </div>
          </form>
        )}
        <p className="hint">
          <Link href="/todos?view=archived">See archived todos</Link>
        </p>
      </div>
    </section>
  );
}
