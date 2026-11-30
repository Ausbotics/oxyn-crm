"use client";

import { useActionState, useEffect, useState } from "react";
import { saveOrganization, type OrgSettingsState } from "@/app/organization-actions";
import { SubmitButton } from "@/components/SubmitButton";

type Org = { name: string; slug: string; timezone: string; slackWebhookUrl: string | null };

/** The organization's name, web address, time zone and Slack link. */
export function OrgSettings({ org, timeZones }: { org: Org; timeZones: string[] }) {
  const [state, action] = useActionState<OrgSettingsState, FormData>(saveOrganization, {});
  const [savedShown, setSavedShown] = useState(false);
  useEffect(() => {
    if (!state.saved) return;
    setSavedShown(true);
    const t = window.setTimeout(() => setSavedShown(false), 2600);
    return () => window.clearTimeout(t);
  }, [state.saved]);
  const bad = (f: string) => (state.field === f ? true : undefined);
  const zones = timeZones.includes(org.timezone) ? timeZones : [org.timezone, ...timeZones];

  return (
    <section className="card" aria-labelledby="org-title" data-tour="org-form">
      <div className="card-head">
        <h2 id="org-title">Organization</h2>
        {savedShown && (
          <span className="saved-tick" role="status">
            Saved
          </span>
        )}
      </div>
      <form action={action} className="form card-pad org-form">
        {state.error && (
          <div className="notice notice-error" role="alert">
            {state.error}
          </div>
        )}
        <div className="field" data-tour="org-name">
          <label htmlFor="org-name">Name</label>
          <input id="org-name" name="name" className="input" required maxLength={60} defaultValue={org.name} aria-invalid={bad("name")} />
        </div>
        <div className="field">
          <label htmlFor="org-slug">Short name</label>
          <input
            id="org-slug"
            name="slug"
            className="input"
            required
            maxLength={40}
            pattern="[a-z0-9]+(-[a-z0-9]+)*"
            defaultValue={org.slug}
            aria-invalid={bad("slug")}
            aria-describedby="org-slug-hint"
          />
          <span className="hint" id="org-slug-hint">
            Small letters, numbers and dashes. It tells your organization apart from others with a similar name.
          </span>
        </div>
        <div className="field" data-tour="org-tz">
          <label htmlFor="org-tz">Time zone</label>
          <select id="org-tz" name="timezone" className="input" defaultValue={org.timezone} aria-invalid={bad("timezone")} aria-describedby="org-tz-hint">
            {zones.map((z) => (
              <option key={z} value={z}>
                {z.replace(/_/g, " ")}
              </option>
            ))}
          </select>
          <span className="hint" id="org-tz-hint">
            Used for &quot;today&quot;, goals and the Slack morning list.
          </span>
        </div>
        <div className="field" data-tour="org-slack">
          <label htmlFor="org-slack">Slack link (optional)</label>
          <input
            id="org-slack"
            name="slack"
            type="url"
            className="input"
            placeholder="https://hooks.slack.com/services/…"
            defaultValue={org.slackWebhookUrl ?? ""}
            aria-invalid={bad("slack")}
            aria-describedby="org-slack-hint"
            autoComplete="off"
          />
          <span className="hint" id="org-slack-hint">
            Every morning, one message in your team channel lists the follow-ups that are due. In Slack, add the Incoming Webhooks app to your
            channel and paste its link here.
          </span>
        </div>
        <div className="actions">
          <SubmitButton className="btn btn-primary" pendingText="Saving…">
            Save changes
          </SubmitButton>
        </div>
      </form>
    </section>
  );
}
