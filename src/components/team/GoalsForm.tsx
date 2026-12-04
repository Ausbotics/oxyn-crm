"use client";

import { useActionState } from "react";
import { saveGoals, type GoalFormState } from "@/app/goal-actions";
import { SubmitButton } from "@/components/SubmitButton";

type Person = { userId: string; name: string; activities: number | null; meetings: number | null };

/** Weekly targets: one default for everyone, and optional numbers for each person (blank = use the default). */
export function GoalsForm({ org, people }: { org: { activities: number | null; meetings: number | null }; people: Person[] }) {
  const [state, action] = useActionState<GoalFormState, FormData>(saveGoals, {});
  const num = (n: number | null) => (n === null ? "" : n);
  return (
    <form action={action} className="tpl-form" key={state.saved ?? 0}>
      <div className="cp-dates">
        <div className="field">
          <label htmlFor="g-org-a">Activities per week (everyone)</label>
          <input id="g-org-a" name="org_a" type="number" min={1} max={10000} inputMode="numeric" className="input" defaultValue={num(org.activities)} placeholder="40" />
        </div>
        <div className="field">
          <label htmlFor="g-org-m">Meetings per week (everyone)</label>
          <input id="g-org-m" name="org_m" type="number" min={1} max={10000} inputMode="numeric" className="input" defaultValue={num(org.meetings)} placeholder="3" />
        </div>
      </div>
      <p className="small muted">An activity is an email sent or a LinkedIn message, call, WhatsApp, meeting or chat logged. The week runs Monday to Sunday in your time zone.</p>
      {people.length > 0 && (
        <table className="cp-people">
          <caption className="small muted">Different numbers for one person (leave blank to use the default above)</caption>
          <tbody>
            {people.map((p) => (
              <tr key={p.userId}>
                <th scope="row">{p.name}</th>
                <td>
                  <input name={`a_${p.userId}`} aria-label={`${p.name}: activities per week`} type="number" min={1} max={10000} inputMode="numeric" className="input" defaultValue={num(p.activities)} placeholder="activities" />
                </td>
                <td>
                  <input name={`m_${p.userId}`} aria-label={`${p.name}: meetings per week`} type="number" min={1} max={10000} inputMode="numeric" className="input" defaultValue={num(p.meetings)} placeholder="meetings" />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
      {state.error && (
        <p className="modal-error" role="alert">
          {state.error}
        </p>
      )}
      {state.saved && <p className="small muted">Saved.</p>}
      <SubmitButton className="a-btn" pendingText="Saving…">
        Save goals
      </SubmitButton>
    </form>
  );
}
