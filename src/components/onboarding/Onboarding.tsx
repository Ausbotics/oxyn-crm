"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import { completeOnboarding } from "@/app/settings-actions";
import { Rays } from "@/components/celebrate/parts";
import { hasConsentClient } from "@/lib/client/consent";
import { THEME_COOKIE, type Theme } from "@/lib/theme";
import { Mascot } from "./Mascot";
import type { Settings } from "./options";
import { STEPS, type StepContext, type StepId } from "./steps";

export { dayOptions, goalOptions, remindOptions } from "./option-lists";

function applyTheme(next: Theme) {
  const root = document.documentElement;
  if (next === "system") root.removeAttribute("data-theme");
  else root.setAttribute("data-theme", next);
  try {
    if (!hasConsentClient("preferences")) return; // not allowed to remember: it still changes for now
    const secure = window.location.protocol === "https:" ? "; secure" : "";
    document.cookie =
      next === "system"
        ? `${THEME_COOKIE}=; path=/; max-age=0; samesite=lax${secure}`
        : `${THEME_COOKIE}=${next}; path=/; max-age=31536000; samesite=lax${secure}`;
  } catch {
    /* the page still switches; it just won't be remembered */
  }
}

export function Onboarding({ firstName, initial, theme: startTheme, orgName }: { firstName: string; initial: Settings; theme: Theme; orgName?: string }) {
  const [step, setStep] = useState<StepId>("welcome");
  const [dir, setDir] = useState<"fwd" | "back">("fwd");
  const [leaving, setLeaving] = useState(false);
  const [name, setName] = useState(initial.name);
  const [remind, setRemind] = useState<string | null>(null);
  const [days, setDays] = useState(String(initial.followUpDays));
  const [goal, setGoal] = useState<string | null>(null);
  const [look, setLook] = useState<Theme>(startTheme);
  const [fromSummary, setFromSummary] = useState(false);
  const [celebrating, setCelebrating] = useState(false);
  const [skipping, setSkipping] = useState(false);
  const [problem, setProblem] = useState("");
  const [, startTransition] = useTransition();
  const heading = useRef<HTMLHeadingElement>(null);
  const formRef = useRef<HTMLFormElement>(null);
  const first = useRef(true);

  const ctx: StepContext = {
    firstName, orgName, heading, name, setName, remind, setRemind, days, setDays, goal, setGoal, look, problem,
    pickLook: (v) => { setLook(v); applyTheme(v); },
    change: (to) => change(to),
    recaps: [],
  };
  const steps = STEPS.filter((s) => !s.skip?.(ctx)).map((s) => s.id);
  const current = STEPS.find((s) => s.id === step) ?? STEPS[0];
  ctx.recaps = STEPS.filter((s) => s.recap).map((s) => ({ id: s.id, title: s.title, text: s.recap!(ctx) }));
  const idx = steps.indexOf(step);
  const pct = Math.max(4, Math.round((idx / (steps.length - 1)) * 100));

  const ready = current.ready ? current.ready(ctx) : true;
  const busy = celebrating || skipping;

  // Each new step: put the cursor on its heading so keyboard and screen-reader users start at the top.
  useEffect(() => {
    if (first.current) { first.current = false; return; }
    heading.current?.focus({ preventScroll: true });
  }, [step]);

  const go = (to: StepId, d: "fwd" | "back") => {
    if (leaving) return;
    setDir(d);
    setLeaving(true);
    window.setTimeout(() => {
      setStep(to);
      setLeaving(false);
    }, 140);
  };

  const next = () => {
    if (!ready || busy) return;
    if (step === "summary") return start();
    if (fromSummary) {
      if (step === "remind" && remind === "yes") return go("when", "fwd");
      setFromSummary(false);
      return go("summary", "fwd");
    }
    const i = steps.indexOf(step);
    go(steps[i + 1], "fwd");
  };
  const back = () => {
    if (idx <= 0 || busy) return;
    if (fromSummary) { setFromSummary(false); return go("summary", "back"); }
    go(steps[idx - 1], "back");
  };
  const change = (to: StepId) => { setFromSummary(true); go(to, "back"); };

  const start = () => {
    setProblem("");
    setCelebrating(true);
    const fd = new FormData(formRef.current ?? undefined);
    // Let the little celebration play, then save and head Home.
    window.setTimeout(() => {
      startTransition(async () => {
        try {
          await completeOnboarding(fd);
        } catch {
          setCelebrating(false);
          setProblem("We couldn't save just now. Please press Start again.");
        }
      });
    }, 1700);
  };

  // "Do this later": finish setup now with what's been picked so far and the saved defaults for the rest, then go Home.
  const later = () => {
    if (busy) return;
    const who = name.trim() || initial.name.trim();
    if (!who) { // A name is the one thing the app needs, so ask for it instead of saving nothing.
      if (step !== "name") go("name", "back");
      return;
    }
    setProblem("");
    setSkipping(true);
    const fd = new FormData();
    fd.set("name", who);
    if (remind === null ? initial.followUpAuto : remind === "yes") fd.set("followUpAuto", "on");
    fd.set("followUpDays", days);
    fd.set("dailyGoal", goal ?? String(initial.dailyGoal));
    fd.set("theme", look);
    startTransition(async () => {
      try {
        await completeOnboarding(fd);
      } catch {
        setSkipping(false);
        setProblem("We couldn't save just now. Please try again.");
      }
    });
  };

  const onKey = (e: React.KeyboardEvent) => {
    if (e.key !== "Enter" || e.shiftKey || e.nativeEvent.isComposing) return;
    const t = e.target as HTMLElement;
    if (t.tagName === "BUTTON" || t.tagName === "A") return;
    e.preventDefault();
    next();
  };

  const cta = step === "welcome" ? "Let's go" : step === "summary" ? "Start" : "Continue";

  return (
    <div className="ob" onKeyDown={onKey}>
      <header className="ob-top">
        <button type="button" className="ob-back" onClick={back} disabled={idx <= 0 || busy} aria-label="Go back">
          <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M15 5l-7 7 7 7" /></svg>
        </button>
        <div className="ob-progress" role="progressbar" aria-label="Setup progress" aria-valuemin={0} aria-valuemax={100} aria-valuenow={pct}>
          <span style={{ width: `${pct}%` }} />
        </div>
      </header>

      <main className="ob-main">
        <div key={step} className={`ob-step ob-dir-${dir}${leaving ? " is-leaving" : ""}`}><current.Step {...ctx} /></div>
      </main>

      <form ref={formRef} onSubmit={(e) => e.preventDefault()} aria-hidden="true" hidden>
        <input type="hidden" name="name" value={name.trim()} />
        {remind === "yes" && <input type="hidden" name="followUpAuto" value="on" />}
        <input type="hidden" name="followUpDays" value={days} />
        <input type="hidden" name="dailyGoal" value={goal ?? String(initial.dailyGoal)} />
        <input type="hidden" name="theme" value={look} />
      </form>

      <footer className="ob-foot">
        {!ready && current.need && <p className="ob-need" id="ob-need">{current.need}</p>}
        {problem && step !== "summary" && <p className="ob-problem" role="alert">{problem}</p>}
        <button type="button" className="a-btn a-btn-lg a-btn-block ob-go" disabled={!ready || busy} aria-describedby={!ready && current.need ? "ob-need" : undefined} onClick={next}>{skipping ? "Saving…" : cta}</button>
        {step !== "summary" && <button type="button" className="ob-skip" onClick={later} disabled={busy}>Do this later</button>}
      </footer>

      {celebrating && (
        <div className="ob-party" role="status">
          <div className="ob-party-art">
            <Rays color="var(--a-blue)" delay={200} />
            <Mascot size={112} className="ob-m-big" />
          </div>
          <p className="ob-party-title a-title">You&apos;re all set, {firstName}!</p>
          <span className="ob-stamp">Ready</span>
        </div>
      )}
    </div>
  );
}
