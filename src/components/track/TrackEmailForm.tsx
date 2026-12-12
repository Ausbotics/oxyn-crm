"use client";

import { Select } from "@/components/Select";
import { FormSection } from "../FormModal";
import { MarkdownTextarea } from "../MarkdownTextarea";
import { ordinal } from "@/lib/follow-up-time";
import { MAX_NOTES } from "@/lib/notes";
import { LeadPicker } from "./LeadPicker";
import type { TrackEmailApi } from "./useTrackEmail";

const EXAMPLE = `Q4 offer for Priya

- Sent her the new pricing
- Follow up on Friday if no reply`;

export function TrackEmailForm({ t }: { t: TrackEmailApi }) {
  const { lead, followUp, recipient, notes, state, fresh, shownEmailError } = t;
  return (
    <div className="form-cols">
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
                    disabled={!t.plain && !on}
                    onClick={() => t.plain && t.setKind(k)}
                  >
                    {k === "new" ? "New email" : "Follow-up"}
                  </button>
                );
              })}
            </div>
            <p className="form-read faint" aria-live="polite">{t.helper}</p>
            {t.earlier && <input type="hidden" name="followUpOf" value={t.earlier.id} />}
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

          {t.templates.length > 0 && (
            <div className="tpl-pick">
                <Select
                  aria-label="Start from a template. Fills in their name, company and city, and replaces the notes"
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

          <div data-tour="track-notes">
          <FormSection title="Notes" description="Optional. Name, topic, anything to remember.">
            <MarkdownTextarea
              label="Notes"
              hideLabel
              name="notes"
              value={notes}
              onChange={t.setNotes}
              rows={10}
              maxLength={MAX_NOTES}
              placeholder={EXAMPLE}
              error={fresh ? state.errors?.notes : undefined}
            />
          </FormSection>
          </div>
        </div>
      <aside className="form-side" aria-label="What will be saved" data-tour="track-side">
          <FormSection title="Subject" description="The first line of your notes.">
            <p className={t.subject ? "form-read" : "form-read faint"}>{t.subject || "No subject yet"}</p>
          </FormSection>
      </aside>
    </div>
  );
}
