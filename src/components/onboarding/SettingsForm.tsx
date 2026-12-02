"use client";

import { useActionState, useState } from "react";
import { saveSettings, type SettingsState } from "@/app/settings-actions";
import { SubmitButton } from "@/components/SubmitButton";
import { Notice } from "@/components/ui";
import { ChoiceGroup } from "./Choices";
import { dayOptions, goalOptions, remindOptions } from "./Onboarding";
import type { Settings } from "./options";

/** "Follow-ups & goals" in Settings: the same choices as setup, saved with one button. */
export function SettingsForm({ initial, showName = true }: { initial: Settings; showName?: boolean }) {
  const [state, action] = useActionState<SettingsState, FormData>(saveSettings, {});
  const [remind, setRemind] = useState(initial.followUpAuto ? "yes" : "no");
  const [days, setDays] = useState(String(initial.followUpDays));
  const [goal, setGoal] = useState(String(initial.dailyGoal));

  return (
    <form action={action} className="card-pad form st-form">
      {state.error && (
        <div id="st-error">
          <Notice kind="error">{state.error}</Notice>
        </div>
      )}
      {state.saved && !state.error && <Notice kind="ok">Saved. Your settings are updated.</Notice>}

      {showName && (
      <div className="field">
        <label htmlFor="st-name">Your name</label>
        <input id="st-name" name="name" className="input" defaultValue={initial.name} required maxLength={60} autoComplete="name" aria-invalid={state.field === "name" || undefined} aria-describedby={state.field === "name" && state.error ? "st-name-hint st-error" : "st-name-hint"} />
        <span className="hint" id="st-name-hint">This is how your team sees you on the leaderboard.</span>
      </div>
      )}

      <div className="st-group">
        <p className="st-label" id="st-remind">Remind me to follow up?</p>
        <ChoiceGroup name="remind" labelId="st-remind" options={remindOptions} value={remind} onChange={setRemind} compact />
        {remind === "yes" && <input type="hidden" name="followUpAuto" value="on" />}
      </div>

      {/* Kept in the form either way, so choosing "No" never loses the days you picked. */}
      <div className="st-group" hidden={remind !== "yes"}>
        <p className="st-label" id="st-days">After how many days?</p>
        <ChoiceGroup name="followUpDays" labelId="st-days" options={dayOptions} value={days} onChange={setDays} compact />
      </div>

      <div className="st-group">
        <p className="st-label" id="st-goal">Emails to send each day</p>
        <ChoiceGroup name="dailyGoal" labelId="st-goal" options={goalOptions} value={goal} onChange={setGoal} compact />
      </div>

      <div className="actions">
        <SubmitButton className="btn btn-primary" pendingText="Saving…">Save settings</SubmitButton>
      </div>
    </form>
  );
}
