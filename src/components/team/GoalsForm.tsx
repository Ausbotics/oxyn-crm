"use client";

import { useActionState } from "react";
import { saveGoals, type GoalFormState } from "@/app/goal-actions";
import { SubmitButton } from "@/components/SubmitButton";
import { NumberStepper } from "@/components/NumberStepper";

type Person = { userId: string; name: string; activities: number | null; meetings: number | null };

function WeekInput({ id, name, label, value, placeholder, start }: { id?: string; name: string; label?: string; value: number | null; placeholder: string; start?: number }) {
  return <NumberStepper id={id} name={name} label={label} defaultValue={value} placeholder={placeholder} start={start} max={10000} unit="/ week" />;
}

export function GoalsForm({ org, people }: { org: { activities: number | null; meetings: number | null }; people: Person[] }) {
  const [state, action] = useActionState<GoalFormState, FormData>(saveGoals, {});
  const defA = org.activities ? String(org.activities) : "–";
  const defM = org.meetings ? String(org.meetings) : "–";

  return (
    <form action={action} key={state.saved ?? 0}>
      <div className="os-body">
        {state.error && (
          <div className="notice notice-error" role="alert">
            {state.error}
          </div>
        )}

        <fieldset className="os-group">
          <legend className="os-group-head">
            <span>
              <b>Team goal</b>
              <small>Applies to everyone unless you set a different number below.</small>
            </span>
          </legend>
          <div className="gl-pair">
            <div className="field">
              <label htmlFor="g-org-a">Activities</label>
              <WeekInput id="g-org-a" name="org_a" value={org.activities} placeholder="40" />
            </div>
            <div className="field">
              <label htmlFor="g-org-m">Meetings</label>
              <WeekInput id="g-org-m" name="org_m" value={org.meetings} placeholder="3" />
            </div>
          </div>
          <p className="hint gl-define">
            <b>Activities</b> count emails sent plus LinkedIn messages, calls, WhatsApps, meetings and chats you log. Leave blank or 0 for no goal.
          </p>
        </fieldset>

        {people.length > 0 && (
          <fieldset className="os-group">
            <legend className="os-group-head">
              <span>
                <b>
                  Per person <span className="os-optional">optional</span>
                </b>
                <small>Override the team goal for someone. Blank uses the team goal.</small>
              </span>
            </legend>
            <table className="gl-people">
              <thead>
                <tr>
                  <th scope="col">Person</th>
                  <th scope="col">Activities</th>
                  <th scope="col">Meetings</th>
                </tr>
              </thead>
              <tbody>
                {people.map((p) => (
                  <tr key={p.userId}>
                    <th scope="row">{p.name}</th>
                    <td>
                      <WeekInput name={`a_${p.userId}`} label={`${p.name}: activities per week`} value={p.activities} placeholder={defA} start={org.activities ?? undefined} />
                    </td>
                    <td>
                      <WeekInput name={`m_${p.userId}`} label={`${p.name}: meetings per week`} value={p.meetings} placeholder={defM} start={org.meetings ?? undefined} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </fieldset>
        )}
      </div>

      <div className="os-foot">
        <span className="hint" role="status">
          {state.saved && !state.error ? "Saved." : "Weeks run Monday to Sunday in your time zone."}
        </span>
        <SubmitButton className="btn btn-primary" pendingText="Saving…">
          Save goals
        </SubmitButton>
      </div>
    </form>
  );
}
