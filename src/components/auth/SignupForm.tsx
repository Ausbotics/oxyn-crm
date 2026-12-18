"use client";

import { Select } from "@/components/Select";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { hasConsentClient } from "@/lib/client/consent";
import { createOrganization } from "@/app/organization-actions";
import { PendingLabel } from "@/components/SubmitButton";
import { authClient } from "@/lib/client/auth-client";
import { TERMS_VERSION } from "@/lib/legal";
import { TermsAgree } from "./TermsAgree";
import { PLANS, TRIAL_DAYS, TRIAL_TIER } from "@/server/plans/plans";
import { authErrorText } from "./errors";
import { PasswordField } from "./PasswordField";
import { ProviderSignIn, type ProviderButton } from "./ProviderSignIn";

type Field = "name" | "email" | "password" | "org";
type Errors = Partial<Record<Field, string>>;

/** The order people fill the form in; the first problem in this order gets focus. */
const ORDER: Field[] = ["name", "email", "password", "org"];

const isEmail = (s: string) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(s);

const MESSAGES = {
  name: "Tell us your name, so your team knows who you are.",
  email: "That email address doesn't look right. It should look like riya@acme.com.",
  password: "Your password needs at least 8 characters.",
  org: "Give your organization a name (at least 2 letters).",
} as const;

function check(field: Field, raw: string): string | undefined {
  const v = field === "password" ? raw : raw.trim();
  if (field === "name") return v ? undefined : MESSAGES.name;
  if (field === "email") return isEmail(v.toLowerCase()) ? undefined : MESSAGES.email;
  if (field === "password") return v.length >= 8 ? undefined : MESSAGES.password;
  return v.length >= 2 ? undefined : MESSAGES.org;
}


function deviceTimeZone(): string {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone || "";
  } catch {
    return "";
  }
}

function allZones(own: string): string[] {
  let list: string[] = [];
  try {
    list = (Intl as unknown as { supportedValuesOf(k: string): string[] }).supportedValuesOf("timeZone");
  } catch {
  }
  return own && !list.includes(own) ? [own, ...list] : list;
}

const OFFLINE = "We couldn't reach OxynCRM. Check your internet connection and try again.";

export function SignupForm({
  account = true,
  cta = "Create my organization",
  providers = [],
}: {
  account?: boolean;
  cta?: string;
  /** Other ways to make the account (Google). Agreeing to the terms below is needed for these too. */
  providers?: ProviderButton[];
}) {
  const formRef = useRef<HTMLFormElement>(null);
  const [busy, setBusy] = useState(false);
  /** Problems with a field, shown under it. */
  const [errors, setErrors] = useState<Errors>({});
  /** A problem that belongs to no field, such as being offline. */
  const [problem, setProblem] = useState<string | null>(null);
  /** After the first submit, fields re-check as they change. */
  const [tried, setTried] = useState(false);
  const [made, setMade] = useState(!account);
  /**
   * The device's time zone is only read when the person has allowed preference cookies. Without that, nothing
   * is detected and the organization starts on the default zone (changeable later in Team settings).
   */
  const [zones, setZones] = useState<string[]>([]);
  const [zone, setZone] = useState("");
  const [ownZone, setOwnZone] = useState("");
  useEffect(() => {
    if (!hasConsentClient("preferences")) return;
    const own = deviceTimeZone();
    const list = allZones(own);
    if (!list.length) return;
    setZones(list);
    setZone(own || list[0]);
    setOwnZone(own);
  }, []);

  const asking = (): Field[] => (made ? ["org"] : ORDER);
  const value = (f: Field) => {
    const el = formRef.current?.elements.namedItem(f);
    return el instanceof HTMLInputElement ? el.value : "";
  };
  const focus = (f: Field) => {
    const el = formRef.current?.elements.namedItem(f);
    if (el instanceof HTMLInputElement) el.focus();
  };

  /** Re-check one field: live after a submit attempt or once it shows an error; on leaving it only if something was typed. */
  function recheck(target: EventTarget, leaving: boolean) {
    if (!(target instanceof HTMLInputElement)) return;
    const f = target.name as Field;
    if (!asking().includes(f)) return;
    if (!tried && !errors[f] && !(leaving && target.value.trim())) return;
    const msg = check(f, target.value);
    setErrors((prev) => (prev[f] === msg ? prev : { ...prev, [f]: msg }));
  }

  const [agreed, setAgreed] = useState(false);
  const [agreeError, setAgreeError] = useState(false);

  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (busy) return;
    setTried(true);
    setProblem(null);

    // Check every field in one pass, so all problems show at once.
    const found: Errors = {};
    for (const f of asking()) {
      const msg = check(f, value(f));
      if (msg) found[f] = msg;
    }
    setErrors(found);
    const first = ORDER.find((f) => found[f]);
    if (first) return focus(first);
    if (!made && !agreed) {
      setAgreeError(true);
      document.getElementById("terms-agree")?.focus();
      return;
    }

    const stop = (text: string, field?: Field) => {
      setBusy(false);
      if (field) {
        setErrors((prev) => ({ ...prev, [field]: text }));
        focus(field);
      } else setProblem(text);
    };

    setBusy(true);
    if (!made) {
      const { error: err } = await authClient.signUp
        .email({ name: value("name").trim(), email: value("email").trim().toLowerCase(), password: value("password"), termsVersion: TERMS_VERSION })
        .catch(() => ({ error: { status: 0 } as { status: number; code?: string } }));
      if (err) {
        const code = (err as { code?: string }).code ?? "";
        return stop(authErrorText(err), code.startsWith("USER_ALREADY") || code === "INVALID_EMAIL" ? "email" : code.startsWith("PASSWORD") ? "password" : undefined);
      }
      setMade(true);
    }
    const out = new FormData();
    out.set("org", value("org").trim());
    if (zone) out.set("timezone", zone);
    const r = await createOrganization({}, out).catch(() => ({ error: OFFLINE, next: undefined, field: undefined }));
    if (r.error || !r.next) return r.error === OFFLINE ? stop(OFFLINE) : stop(r.error ?? "Something went wrong just now. Please try again.", "org");
    window.location.assign(r.next);
  }

  const describe = (f: Field, hint?: string) => [errors[f] ? `${f}-error` : "", hint ?? ""].filter(Boolean).join(" ") || undefined;
  const errorText = (f: Field) =>
    errors[f] && (
      <span className="error" id={`${f}-error`}>
        {errors[f]}
        {f === "email" && /Sign in/.test(errors[f] ?? "") && (
          <>
            {" "}
            <Link href="/login">Go to sign in</Link>
          </>
        )}
      </span>
    );
  const both = account && !made;

  return (
    <form
      ref={formRef}
      className="form signup-form"
      onSubmit={submit}
      onInput={(e) => recheck(e.target, false)}
      onBlur={(e) => {
        // Heading straight for the button: checking now would push it down under the pointer. Submit checks everything.
        if (e.relatedTarget instanceof HTMLButtonElement && e.relatedTarget.type === "submit") return;
        recheck(e.target, true);
      }}
      noValidate
      aria-busy={busy || undefined}
    >
      {problem && (
        <div className="notice notice-error auth-error" role="alert">
          {problem}
        </div>
      )}
      {account && made && (
        <div className="notice notice-info auth-error" role="status">
          Your account is ready. Now name your organization.
        </div>
      )}

      {both && (
        <ProviderSignIn
          providers={providers}
          mode="signup"
          termsAgreed={agreed}
          onNeedTerms={() => {
            setAgreeError(true);
            document.getElementById("terms-agree")?.focus();
          }}
        />
      )}

      {both && (
        <div className="signup-group" role="group" aria-labelledby="signup-you" aria-describedby="signup-you-note">
          <h2 className="signup-group-title" id="signup-you">
            You
          </h2>
          <p className="signup-group-note" id="signup-you-note">
            The account you&apos;ll sign in with.
          </p>
          <div className="signup-row">
          <div className="field">
            <label htmlFor="name">Your name</label>
            <input id="name" name="name" className="input" autoFocus autoComplete="name" maxLength={60} placeholder="Riya Kapoor" aria-invalid={errors.name ? true : undefined} aria-describedby={describe("name")} />
            {errorText("name")}
          </div>
          <div className="field">
            <label htmlFor="email">Work email</label>
            <input
              id="email"
              name="email"
              type="email"
              inputMode="email"
              className="input"
              autoComplete="email"
              autoCapitalize="none"
              spellCheck={false}
              placeholder="riya@acme.com"
              aria-invalid={errors.email ? true : undefined}
              aria-describedby={describe("email")}
            />
            {errorText("email")}
          </div>
          </div>
          <PasswordField id="password" label="Choose a password" autoComplete="new-password" hint="At least 8 characters." error={errors.password} />
        </div>
      )}

      <div className="signup-group" role="group" aria-labelledby="signup-org" aria-describedby={both ? "signup-org-note" : undefined}>
        <h2 className={both ? "signup-group-title" : "sr-only"} id="signup-org">
          Your organization
        </h2>
        {both && (
          <p className="signup-group-note" id="signup-org-note">
            The shared space your team joins.
          </p>
        )}
        <div className="field">
          <label htmlFor="org">Organization name</label>
          <input
            id="org"
            name="org"
            className="input"
            maxLength={60}
            autoFocus={!both}
            autoComplete="organization"
            placeholder="Acme Sales"
            aria-invalid={errors.org ? true : undefined}
            aria-describedby={describe("org", "org-hint")}
          />
          {errorText("org")}
          <span className="hint" id="org-hint">
            Usually your company or team. You can change it later.
          </span>
        </div>
        {zones.length > 0 && (
          <div className="field">
            <label htmlFor="org-zone">Time zone</label>
            <Select
              id="org-zone"
              value={zone}
              onChange={setZone}
              aria-describedby="org-zone-hint"
              searchPlaceholder="Find a city or region…"
              options={zones.map((z) => ({ value: z, label: z.replace(/_/g, " "), hint: z === ownZone ? "This device" : undefined }))}
            />
            <span className="hint" id="org-zone-hint">
              Decides what &quot;today&quot; means for goals and reminders. Change it later in Team settings.
            </span>
          </div>
        )}
      </div>

      {!made && <TermsAgree checked={agreed} error={agreeError} onChange={(v) => { setAgreed(v); if (v) setAgreeError(false); }} />}

      <div className="signup-submit">
        <button type="submit" className="btn btn-primary btn-lg tb" disabled={busy} aria-describedby="signup-trial">
          <PendingLabel pending={busy} pendingText={made ? "Setting things up…" : "Creating your account…"}>
            {cta}
          </PendingLabel>
        </button>
        <p className="signup-trial" id="signup-trial">
          Your organization starts with {TRIAL_DAYS} days of {PLANS[TRIAL_TIER].name} free. No card needed.
        </p>
      </div>
    </form>
  );
}
