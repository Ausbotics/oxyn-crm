"use client";

import { useActionState, useState } from "react";
import { updateCampaign, type CampaignFormState } from "@/app/campaign-actions";
import { SubmitButton } from "@/components/SubmitButton";
import { NumberStepper } from "@/components/NumberStepper";
import { CAMPAIGN_KINDS, KIND_LABEL, MAX_CAMPAIGN_DAYS, MAX_TARGET, type CampaignRecord } from "@/lib/campaigns";

const DAY_MS = 86_400_000;

function daysBetween(from: string, to: string): number | null {
  const a = Date.parse(`${from}T00:00:00Z`);
  const b = Date.parse(`${to}T00:00:00Z`);
  return Number.isNaN(a) || Number.isNaN(b) ? null : Math.round((b - a) / DAY_MS) + 1;
}

function lengthNote(days: number | null): { text: string; bad: boolean } | null {
  if (days === null) return null;
  if (days < 1) return { text: "The end day is before the start day.", bad: true };
  if (days > MAX_CAMPAIGN_DAYS) return { text: "A campaign can run for up to a year.", bad: true };
  return { text: days === 1 ? "Runs for 1 day" : `Runs for ${days} days`, bad: false };
}

function pace(target: number, days: number | null): string | null {
  if (!target || !days || days < 1) return null;
  const perDay = target / days;
  if (perDay >= 1) return `≈ ${Math.round(perDay * 10) / 10} a day`;
  const perWeek = perDay * 7;
  return perWeek >= 1 ? `≈ ${Math.round(perWeek * 10) / 10} a week` : null;
}

export function CampaignFields({ campaign }: { campaign?: CampaignRecord }) {
  const today = new Date().toLocaleDateString("en-CA");
  const inTwoWeeks = new Date(Date.now() + 13 * DAY_MS).toLocaleDateString("en-CA");
  const p = campaign ? `cp-e-${campaign.id}` : "cp";
  const target = (k: string) => campaign?.targets.find((t) => t.kind === k)?.target;

  const [from, setFrom] = useState(campaign?.startsOn ?? today);
  const [to, setTo] = useState(campaign?.endsOn ?? inTwoWeeks);
  const [goals, setGoals] = useState<Record<string, number>>(() =>
    Object.fromEntries((campaign?.targets ?? []).map((t) => [t.kind, t.target])),
  );
  const days = daysBetween(from, to);
  const length = lengthNote(days);
  const anyTarget = Object.values(goals).some((n) => n > 0);

  return (
    <>
      <div className="field">
        <label htmlFor={`${p}-name`}>Name</label>
        <input id={`${p}-name`} name="name" className="input" required maxLength={80} placeholder="e.g. December push" defaultValue={campaign?.name} autoFocus={!campaign} />
      </div>

      <div className="cp-when">
        <div className="cp-dates">
          <div className="field">
            <label htmlFor={`${p}-from`}>Starts</label>
            <input id={`${p}-from`} name="startsOn" type="date" className="input" required value={from} onChange={(e) => setFrom(e.target.value)} />
          </div>
          <div className="field">
            <label htmlFor={`${p}-to`}>Ends</label>
            <input id={`${p}-to`} name="endsOn" type="date" className="input" required min={from} value={to} onChange={(e) => setTo(e.target.value)} />
          </div>
        </div>
        {length && (
          <p className={length.bad ? "cp-note cp-note-bad" : "cp-note"} role={length.bad ? "alert" : undefined}>
            {length.text}
          </p>
        )}
      </div>

      <div className="field">
        <label htmlFor={`${p}-tag`}>
          Lead tag <span className="cp-optional">optional</span>
        </label>
        <input id={`${p}-tag`} name="tag" className="input" maxLength={60} placeholder="e.g. saas" defaultValue={campaign?.tag ?? ""} aria-describedby={`${p}-tag-hint`} />
        <p className="hint" id={`${p}-tag-hint`}>
          Only count activity with leads that have this tag. Leave blank to count all leads.
        </p>
      </div>

      <fieldset className="cp-targets" aria-describedby={`${p}-targets-hint`}>
        <legend>Team targets</legend>
        <p className={anyTarget ? "hint cp-targets-hint" : "hint cp-targets-hint cp-targets-need"} id={`${p}-targets-hint`}>
          Set at least one. Leave the rest blank.
        </p>
        <div className="cp-target-grid">
          {CAMPAIGN_KINDS.map((k) => {
            const n = goals[k] ?? 0;
            const rate = pace(n, days);
            return (
              <div className="cp-target" key={k}>
                <label htmlFor={`${p}-t-${k}`}>{KIND_LABEL[k]}</label>
                <NumberStepper
                  id={`${p}-t-${k}`}
                  name={`t_${k}`}
                  max={MAX_TARGET}
                  defaultValue={target(k) ?? null}
                  onValueChange={(v) => setGoals((g) => ({ ...g, [k]: v ?? 0 }))}
                />
                <span className="cp-pace" aria-live="polite">{rate ?? ""}</span>
              </div>
            );
          })}
        </div>
      </fieldset>
    </>
  );
}

export function CampaignForm({ campaign }: { campaign: CampaignRecord }) {
  const [state, action] = useActionState<CampaignFormState, FormData>(updateCampaign.bind(null, campaign.id), {});
  return (
    <form action={action} className="tpl-form">
      <CampaignFields campaign={campaign} />
      {state.error && (
        <p className="modal-error" role="alert">
          {state.error}
        </p>
      )}
      {state.saved && !state.error && (
        <p className="small muted" role="status">
          Saved.
        </p>
      )}
      <SubmitButton className="a-btn" pendingText="Saving…">
        Save changes
      </SubmitButton>
    </form>
  );
}
