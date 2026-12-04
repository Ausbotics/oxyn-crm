"use client";

import { useActionState } from "react";
import { savePersonalSlack, testPersonalSlack, type PersonalSlackState } from "@/app/slack-actions";
import { SubmitButton } from "@/components/SubmitButton";
import { Notice } from "@/components/ui";

/** Your own Slack link for this organization: a personal morning message, separate from the team channel. */
export function PersonalSlackForm({ orgName, set }: { orgName: string; set: boolean }) {
  const [state, save] = useActionState<PersonalSlackState, FormData>(savePersonalSlack, { set });
  const [test, runTest] = useActionState<PersonalSlackState>(testPersonalSlack, {});
  const isSet = state.set ?? set;
  return (
    <section className="card">
      <div className="card-head">
        <h2>Your own Slack message</h2>
        <span className="aside">{orgName} only</span>
      </div>
      <div className="card-pad form">
        <p className="small muted">
          Get your own message each morning: your follow-ups due, your leads that went quiet, the pipeline and yesterday&apos;s league. It is separate from the team channel and only you can see this link.
        </p>
        <ol className="small muted">
          <li>In Slack, open Apps and add &quot;Incoming Webhooks&quot;.</li>
          <li>Choose your own name (so it comes as a direct message to you), then copy the link.</li>
          <li>Paste it below. It starts with https://hooks.slack.com/services/</li>
        </ol>
        {state.error && <Notice kind="error">{state.error}</Notice>}
        {state.message && !state.error && <Notice kind="ok">{state.message}</Notice>}
        <form action={save} className="form">
          <div className="field">
            <label htmlFor="ps-url">Slack link</label>
            <input id="ps-url" name="url" className="input" type="password" autoComplete="off" spellCheck={false} placeholder={isSet ? "Saved. Paste a new one to replace it, or save empty to remove" : "https://hooks.slack.com/services/…"} />
          </div>
          <div className="actions">
            <SubmitButton className="btn btn-primary" pendingText="Saving…">
              Save
            </SubmitButton>
          </div>
        </form>
        {isSet && (
          <form action={runTest} className="form">
            {test.error && <Notice kind="error">{test.error}</Notice>}
            {test.message && !test.error && <Notice kind="ok">{test.message}</Notice>}
            <div className="actions">
              <SubmitButton className="btn" pendingText="Sending…">
                Send a test message
              </SubmitButton>
            </div>
          </form>
        )}
      </div>
    </section>
  );
}
