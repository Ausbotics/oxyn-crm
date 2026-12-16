"use client";

import { Select } from "@/components/Select";
import { FormSection } from "../FormModal";
import { MarkdownTextarea } from "../MarkdownTextarea";
import { ordinal } from "@/lib/follow-up-time";
import { MAX_NOTES } from "@/lib/notes";
import { MAX_DRAFT_BODY, MAX_DRAFT_SUBJECT } from "@/lib/email-drafts";
import { LeadPicker } from "./LeadPicker";
import type { TrackEmailApi } from "./useTrackEmail";

const EXAMPLE = `Q4 offer for Priya

- Sent her the new pricing
- Follow up on Friday if no reply`;

export function TrackEmailForm({ t }: { t: TrackEmailApi }) {
  const { lead, followUp, recipient, notes, state, fresh, shownEmailError } = t;
  return (
    <div className="form-cols form-cols-even">
      <div className="form-main" ref={t.bodyRef}>
          <div className="form-kind" data-tour="track-kind">
            <div className="segmented" role="group" aria-label="What kind of email">
              {(["new", "follow"] as const).map((k) => {
                const on = t.asFollowUp ? k === "follow" : k === "new";
                return (
                  <button
                    key={k}
                    type="button"
                    aria-pressed={on}
                    disabled={!!followUp || (k === "follow" && !t.canFollow)}
                    title={k === "follow" && lead && !t.canFollow ? "You haven't sent this lead an email to follow up yet." : undefined}
                    onClick={() => t.setKind(k)}
                  >
                    {k === "new" ? "New email" : "Follow-up"}
                  </button>
                );
              })}
            </div>
            <p className="form-read faint" aria-live="polite">{t.helper}</p>
            {t.asFollowUp && !followUp && t.parentOptions.length > 0 && (
              <div className="field">
                <label id="track-parent-label">
                  The email you&apos;re following up<span className="req" aria-hidden="true"> *</span>
                </label>
                {t.parent && <input type="hidden" name="followUpOf" value={t.parent.tailId} />}
                <Select
                  aria-labelledby="track-parent-label"
                  value={t.parent?.id ?? ""}
                  placeholder="Pick the email…"
                  searchPlaceholder="Find an email…"
                  options={t.parentOptions}
                  invalid={t.parentTouched && !!t.parentError}
                  onChange={(v) => t.setPickedId(v || null)}
                />
              </div>
            )}
            {t.parentTouched && t.parentError && <span className="error" role="alert">{t.parentError}</span>}
          </div>

          <FormSection title="Who it's for" description={followUp ? `Same person as your ${ordinal(followUp.step - 1)} email.` : lead ? "Held for you once saved." : undefined}>
            <div className="field" data-tour="track-recipient">
              <label htmlFor="track-recipient">
                Their email address<span className="req" aria-hidden="true"> *</span>
              </label>
              <input
                ref={t.emailRef}
                id="track-recipient"
                name="recipient"
                type="email"
                className="input"
                required
                autoFocus={!lead && !followUp}
                readOnly={!!(lead || followUp)}
                aria-readonly={lead || followUp ? true : undefined}
                autoComplete="off"
                autoCapitalize="off"
                spellCheck={false}
                placeholder="priya@acme.com"
                value={recipient}
                aria-invalid={shownEmailError ? true : undefined}
                aria-describedby={shownEmailError ? "track-recipient-error" : undefined}
                onChange={(e) => t.setRecipient(e.target.value)}
                onBlur={t.look}
              />
              <LeadPicker lead={lead} followUp={followUp} onDrop={t.dropLead} />
              {shownEmailError && (
                <span className="error" id="track-recipient-error" role="alert">{shownEmailError}</span>
              )}
            </div>
          </FormSection>

          <div data-tour="track-notes">
          <FormSection title="Notes" description="Optional. Anything to remember about it, for you and your admin.">
            <MarkdownTextarea
              label="Notes"
              hideLabel
              name="notes"
              value={notes}
              onChange={t.setNotes}
              rows={6}
              maxLength={MAX_NOTES}
              placeholder={EXAMPLE}
              error={fresh ? state.errors?.notes : undefined}
            />
          </FormSection>
          </div>
        </div>
      <aside className="form-side" aria-label="The email you sent" data-tour="track-side">
          <FormSection title="The email" description="Optional. Leave both empty if you wrote it outside the app.">
            {t.templates.length > 0 && (
              <div className="tpl-pick">
                <Select
                  aria-label="Start from a template. Fills in the subject and text with their name, company and city"
                  value=""
                  placeholder="Start from a template…"
                  searchPlaceholder="Find a template…"
                  options={t.templates.map((x) => ({ value: x.id, label: x.name }))}
                  onChange={(v) => {
                    if (v) t.applyTemplate(v);
                  }}
                />
                {t.tplMissing.length > 0 && <p className="form-read faint">Fill in the [brackets] yourself: we don&apos;t have their {t.tplMissing.join(", ").replace(/_/g, " ")}.</p>}
              </div>
            )}
            <div className="field">
              <label htmlFor="track-subject">Subject</label>
              <input
                id="track-subject"
                name="subject"
                className="input"
                autoComplete="off"
                maxLength={MAX_DRAFT_SUBJECT}
                value={t.subject}
                onChange={(e) => t.setSubject(e.target.value)}
                placeholder="A quick idea for Acme"
                aria-invalid={fresh && state.errors?.subject ? true : undefined}
              />
              {fresh && state.errors?.subject && <span className="error" role="alert">{state.errors.subject}</span>}
            </div>
            <MarkdownTextarea
              label="Text"
              name="body"
              value={t.body}
              onChange={t.setBody}
              rows={12}
              maxLength={MAX_DRAFT_BODY}
              placeholder={"Hi Priya,\n\n…"}
              error={fresh ? state.errors?.body : undefined}
            />
          </FormSection>
      </aside>
    </div>
  );
}
