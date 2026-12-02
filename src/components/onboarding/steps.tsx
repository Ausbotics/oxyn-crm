"use client";

import type { ReactNode, RefObject } from "react";
import type { Theme } from "@/lib/theme";
import { ChoiceGroup } from "./Choices";
import { Speaker } from "./Mascot";
import { GOAL_CHOICES, THEME_CHOICES } from "./options";
import { dayOptions, goalOptions, lookOptions, remindOptions } from "./option-lists";

export type StepId = "welcome" | "name" | "remind" | "when" | "goal" | "look" | "summary";

/** Everything a step can read or change. The wizard owns the answers; a step only draws them. */
export type StepContext = {
  firstName: string;
  orgName?: string;
  heading: RefObject<HTMLHeadingElement | null>;
  name: string;
  setName: (v: string) => void;
  remind: string | null;
  setRemind: (v: string) => void;
  days: string;
  setDays: (v: string) => void;
  goal: string | null;
  setGoal: (v: string) => void;
  look: Theme;
  pickLook: (v: Theme) => void;
  problem: string;
  /** Jump back to one step from the summary. */
  change: (to: StepId) => void;
  /** The summary lines, in order, filled in by the steps that have one. */
  recaps: { id: StepId; title: string; text: string }[];
};

export type StepDef = {
  id: StepId;
  /** The short name used for this answer on the summary ("Your name", "Reminders"...). */
  title: string;
  Step: (c: StepContext) => ReactNode;
  /** True when the Continue button should work. Steps without it are always ready. */
  ready?: (c: StepContext) => boolean;
  /** One short line shown beside the disabled Continue button, saying what to do to turn it on. */
  need?: string;
  /** Shows the answer on the summary. Steps without it are not listed there. */
  recap?: (c: StepContext) => string;
  /** True when the step is left out. */
  skip?: (c: StepContext) => boolean;
};

function Welcome({ firstName, orgName, heading }: StepContext) {
  return (
    <div className="ob-hero">
      <Speaker headingRef={heading}>Hi {firstName}! Let&apos;s set up OxynCRM in a minute.</Speaker>
      {orgName && <p className="ob-org">You&apos;re in <b>{orgName}</b>.</p>}
      <p className="ob-lede">A few quick questions, one at a time. You can change every answer later in Settings.</p>
    </div>
  );
}

function NameStep({ heading, name, setName }: StepContext) {
  return (
    <>
      <Speaker headingRef={heading} id="ob-q">What should we call you?</Speaker>
      <div className="ob-field">
        <label htmlFor="ob-name" className="ob-sr">Your name</label>
        <input id="ob-name" className="ob-input" value={name} onChange={(e) => setName(e.target.value)} autoComplete="name" maxLength={60} placeholder="Your name" />
        <p className="ob-help">This is how your team sees you on the leaderboard.</p>
      </div>
    </>
  );
}

function RemindStep({ heading, remind, setRemind }: StepContext) {
  return (
    <>
      <Speaker headingRef={heading} id="ob-q">Should we remind you to follow up?</Speaker>
      <ChoiceGroup name="remind" labelId="ob-q" options={remindOptions} value={remind} onChange={setRemind} />
    </>
  );
}

function WhenStep({ heading, days, setDays }: StepContext) {
  return (
    <>
      <Speaker headingRef={heading} id="ob-q">After how many days?</Speaker>
      <ChoiceGroup name="days" labelId="ob-q" options={dayOptions} value={days} onChange={setDays} compact />
      <p className="ob-help">If they haven&apos;t replied by then, a short nudge often helps.</p>
    </>
  );
}

function GoalStep({ heading, goal, setGoal }: StepContext) {
  return (
    <>
      <Speaker headingRef={heading} id="ob-q">How many emails do you want to send a day?</Speaker>
      <ChoiceGroup name="goal" labelId="ob-q" options={goalOptions} value={goal} onChange={setGoal} />
      <p className="ob-help">You can change this anytime in Settings.</p>
    </>
  );
}

function LookStep({ heading, look, pickLook }: StepContext) {
  return (
    <>
      <Speaker headingRef={heading} id="ob-q">Pick how it looks</Speaker>
      <ChoiceGroup name="look" labelId="ob-q" options={lookOptions} value={look} onChange={(v) => pickLook(v as Theme)} compact />
    </>
  );
}

function SummaryStep({ heading, recaps, change, problem }: StepContext) {
  return (
    <>
      <Speaker headingRef={heading} id="ob-q">All set? Here&apos;s what you picked.</Speaker>
      <dl className="ob-recap">
        {recaps.map((r) => (
          <div className="ob-row" key={r.title}>
            <div><dt>{r.title}</dt><dd>{r.text}</dd></div>
            <button type="button" className="ob-change" onClick={() => change(r.id)} aria-label={`Change ${r.title.toLowerCase()}`}>Change</button>
          </div>
        ))}
      </dl>
      {problem && <p className="ob-problem" role="alert">{problem}</p>}
    </>
  );
}

/** The questions, in order. To add one: write its component and add a line here. */
export const STEPS: StepDef[] = [
  { id: "welcome", title: "Welcome", Step: Welcome },
  { id: "name", title: "Your name", Step: NameStep, ready: (c) => c.name.trim().length > 0, need: "Type your name to continue.", recap: (c) => c.name.trim() },
  {
    id: "remind",
    title: "Reminders",
    Step: RemindStep,
    ready: (c) => c.remind !== null,
    need: "Pick one to continue.",
    recap: (c) => (c.remind === "yes" ? `After ${c.days} days` : "No reminders"),
  },
  { id: "when", title: "When", Step: WhenStep, skip: (c) => c.remind === "no" },
  {
    id: "goal",
    title: "Daily goal",
    Step: GoalStep,
    ready: (c) => c.goal !== null,
    need: "Pick one to continue.",
    recap: (c) => {
      const g = GOAL_CHOICES.find((x) => String(x.n) === c.goal);
      return g ? `${g.label}, ${g.n} emails a day` : "";
    },
  },
  { id: "look", title: "Look", Step: LookStep, recap: (c) => THEME_CHOICES.find((o) => o.value === c.look)?.title ?? "" },
  { id: "summary", title: "Summary", Step: SummaryStep },
];
