"use client";

import { Select } from "@/components/Select";
import { useActionState, useEffect, useState } from "react";
import { saveOrganization, type OrgSettingsState } from "@/app/organization-actions";
import { disconnectSlack } from "@/app/slack-actions";
import { SubmitButton } from "@/components/SubmitButton";
import { CardHead } from "@/components/ui";

type Org = {
  name: string;
  slug: string;
  timezone: string;
  slackWebhookUrl: string | null;
  slackTeamName: string | null;
  slackChannel: string | null;
  slackConfigUrl: string | null;
};

export function OrgSettings({ org, timeZones, slackOAuth = false }: { org: Org; timeZones: string[]; slackOAuth?: boolean }) {
  const [state, action] = useActionState<OrgSettingsState, FormData>(saveOrganization, {});
  const [savedShown, setSavedShown] = useState(false);
  useEffect(() => {
    if (!state.saved) return;
    setSavedShown(true);
    const t = window.setTimeout(() => setSavedShown(false), 2600);
    return () => window.clearTimeout(t);
  }, [state.saved]);
  const fromOAuth = Boolean(org.slackWebhookUrl && (org.slackChannel || org.slackTeamName));
  const bad = (f: string) => (state.field === f ? true : undefined);
  const webhookField = (tour?: string) => (
    <div className="field" data-tour={tour}>
      <label htmlFor="org-slack">Webhook link</label>
      <input
        id="org-slack"
        name="slack"
        type="url"
        className="input os-mono"
        placeholder="https://hooks.slack.com/services/…"
        defaultValue={org.slackWebhookUrl ?? ""}
        aria-invalid={bad("slack")}
        aria-describedby="org-slack-hint"
        autoComplete="off"
        spellCheck={false}
      />
      <span className="hint" id="org-slack-hint">
        In Slack, add the Incoming Webhooks app to your channel and paste its link here. Leave blank to turn the morning list off.
      </span>
    </div>
  );
  const zones = timeZones.includes(org.timezone) ? timeZones : [org.timezone, ...timeZones];

  return (
    <section className="card" aria-labelledby="org-title" data-tour="org-form">
      <CardHead id="org-title" title="Organization" sub="How your team shows up, and when its day starts.">
        {savedShown && (
          <span className="saved-tick" role="status">
            Saved
          </span>
        )}
      </CardHead>
      <form action={action} className="org-form">
        <div className="os-body">
          {state.error && (
            <div className="notice notice-error" role="alert">
              {state.error}
            </div>
          )}

          <fieldset className="os-group">
            <legend className="os-group-head">
              <span>
                <b>Identity</b>
                <small>The name your team sees everywhere.</small>
              </span>
            </legend>
            <div className="field" data-tour="org-name">
              <label htmlFor="org-name">Name</label>
              <input id="org-name" name="name" className="input" required maxLength={60} defaultValue={org.name} aria-invalid={bad("name")} />
            </div>
            <div className="field">
              <label htmlFor="org-slug">Short name</label>
              <input
                id="org-slug"
                name="slug"
                className="input os-mono"
                required
                maxLength={40}
                pattern="[a-z0-9]+(-[a-z0-9]+)*"
                defaultValue={org.slug}
                aria-invalid={bad("slug")}
                aria-describedby="org-slug-hint"
                spellCheck={false}
                autoCapitalize="off"
              />
              <span className="hint" id="org-slug-hint">
                Small letters, numbers and dashes. It tells your organization apart from others with a similar name.
              </span>
            </div>
          </fieldset>

          <fieldset className="os-group">
            <legend className="os-group-head">
              <span>
                <b>Time</b>
                <small>Sets when &quot;today&quot; begins for goals and reminders.</small>
              </span>
            </legend>
            <div className="field" data-tour="org-tz">
              <label htmlFor="org-tz">Time zone</label>
              <Select
                id="org-tz"
                name="timezone"
                defaultValue={org.timezone}
                invalid={!!bad("timezone")}
                aria-describedby="org-tz-hint"
                searchPlaceholder="Find a city or region…"
                options={zones.map((z) => ({ value: z, label: z.replace(/_/g, " ") }))}
              />
              <span className="hint" id="org-tz-hint">
                Used for &quot;today&quot;, goals and the Slack morning list.
              </span>
            </div>
          </fieldset>

          <fieldset className="os-group">
            <legend className="os-group-head">
              <span>
                <b>
                  Slack <span className="os-optional">optional</span>
                </b>
                <small>A morning list of due follow-ups in your team channel.</small>
              </span>
              {org.slackWebhookUrl && <span className="os-badge">Connected</span>}
            </legend>
            {fromOAuth ? (
              <div className="field" data-tour="org-slack">
                <p className="hint">
                  Posting to <b>{org.slackChannel ?? "a channel"}</b>
                  {org.slackTeamName && (
                    <>
                      {" "}
                      in <b>{org.slackTeamName}</b>
                    </>
                  )}
                  .
                </p>
                <div className="slack-actions">
                  <a className="a-btn a-btn-ghost a-btn-sm" href="/api/slack/oauth/start">
                    Change channel
                  </a>
                  <button type="submit" className="a-btn a-btn-ghost a-btn-sm" formAction={disconnectSlack} formNoValidate>
                    Disconnect
                  </button>
                  {org.slackConfigUrl && (
                    <a className="a-btn a-btn-ghost a-btn-sm" href={org.slackConfigUrl} target="_blank" rel="noopener noreferrer">
                      Manage in Slack
                    </a>
                  )}
                </div>
              </div>
            ) : slackOAuth ? (
              <>
                <div className="field" data-tour="org-slack">
                  <div className="slack-actions">
                    <a className="a-btn a-btn-sm" href="/api/slack/oauth/start">
                      Add to Slack
                    </a>
                  </div>
                  <span className="hint">Slack asks which channel to post to. Save any other changes here first.</span>
                </div>
                <details open={Boolean(org.slackWebhookUrl)}>
                  <summary className="hint">Or paste a webhook link</summary>
                  {webhookField()}
                </details>
              </>
            ) : (
              webhookField("org-slack")
            )}
          </fieldset>
        </div>

        <div className="os-foot">
          <span className="hint">Changes apply to everyone in {org.name}.</span>
          <SubmitButton className="btn btn-primary" pendingText="Saving…">
            Save changes
          </SubmitButton>
        </div>
      </form>
    </section>
  );
}
