"use client";

import { useActionState, useState } from "react";
import { saveProfile, type ProfileState } from "@/app/settings-actions";
import { SubmitButton } from "@/components/SubmitButton";
import { authErrorText } from "@/components/auth/errors";
import { Notice } from "@/components/ui";
import { authClient } from "@/lib/client/auth-client";

export function ProfileSection({ name, email }: { name: string; email: string }) {
  const [state, action] = useActionState<ProfileState, FormData>(saveProfile, {});
  // The password box only shows up once the email box holds a different address.
  const [typed, setTyped] = useState(email);
  const changingEmail = typed.trim().toLowerCase() !== email.toLowerCase();
  return (
    <>
      <section className="card">
        <div className="card-head"><h2>Your details</h2></div>
        <form action={action} className="card-pad form">
          {state.error && <Notice kind="error">{state.error}</Notice>}
          {state.saved && !state.error && <Notice kind="ok">Saved. Your details are updated.</Notice>}
          <div className="field">
            <label htmlFor="pf-name">Your name</label>
            <input id="pf-name" name="name" className="input" defaultValue={name} required maxLength={80} autoComplete="name" aria-invalid={state.field === "name" || undefined} />
            <span className="hint">This is how your team sees you.</span>
          </div>
          <div className="field">
            <label htmlFor="pf-email">Email</label>
            <input id="pf-email" name="email" type="email" className="input" value={typed} onChange={(e) => setTyped(e.target.value)} required autoComplete="email" aria-invalid={state.field === "email" || undefined} />
            <span className="hint">The address you sign in with.</span>
          </div>
          {changingEmail && (
            <div className="field">
              <label htmlFor="pf-confirm">Confirm with your password</label>
              <input id="pf-confirm" name="current" type="password" className="input" required autoComplete="current-password" aria-invalid={state.field === "current" || undefined} />
              <span className="hint">Needed to change the address you sign in with.</span>
            </div>
          )}
          <div className="actions"><SubmitButton className="btn btn-primary" pendingText="Saving…">Save details</SubmitButton></div>
        </form>
      </section>
      <PasswordForm />
    </>
  );
}

function PasswordForm() {
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ kind: "ok" | "error"; text: string } | null>(null);

  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget;
    const f = new FormData(form);
    const current = String(f.get("current") ?? "");
    const next = String(f.get("password") ?? "");
    if (next.length < 8) return setMsg({ kind: "error", text: "Your new password needs at least 8 characters." });
    setBusy(true);
    setMsg(null);
    const { error } = await authClient.changePassword({ currentPassword: current, newPassword: next, revokeOtherSessions: true });
    setBusy(false);
    if (error) {
      if (error.code === "PASSWORD_TOO_WEAK") return setMsg({ kind: "error", text: authErrorText(error) });
      if (error.status === 429) return setMsg({ kind: "error", text: authErrorText(error) });
      const wrong = /invalid|incorrect|wrong/i.test(error.message ?? "") || error.status === 400;
      return setMsg({ kind: "error", text: wrong ? "Your current password isn't right. Try typing it again." : "We couldn't change your password just now. Please try again." });
    }
    form.reset();
    setMsg({ kind: "ok", text: "Your password has been changed. Use the new one next time you sign in." });
  }

  return (
    <section className="card">
      <div className="card-head"><h2>Change password</h2></div>
      <form onSubmit={submit} className="card-pad form">
        {msg && <Notice kind={msg.kind}>{msg.text}</Notice>}
        <div className="field">
          <label htmlFor="pw-current">Current password</label>
          <input id="pw-current" name="current" type="password" className="input" required autoComplete="current-password" />
        </div>
        <div className="field">
          <label htmlFor="pw-new">New password</label>
          <input id="pw-new" name="password" type="password" className="input" required minLength={8} autoComplete="new-password" aria-describedby="pw-hint" />
          <span className="hint" id="pw-hint">At least 8 characters.</span>
        </div>
        <div className="actions"><button type="submit" className="btn btn-primary" disabled={busy}>{busy ? "Saving…" : "Save new password"}</button></div>
      </form>
    </section>
  );
}
