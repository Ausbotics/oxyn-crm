"use client";

import { Demo } from "./Demo";
import { TouchChips } from "./TouchChips";
import { TouchCopy } from "./TouchCopy";
import { TouchProgress } from "./TouchProgress";
import { TouchSent } from "./TouchSent";
import { TouchStreakRisk } from "./TouchStreakRisk";

/** Small touches: tiny feedback moments in everyday use. Each stage has a real button to press, and it plays on every press. */
export function MoreSmall({ calm }: { calm: boolean }) {
  return (
    <>
      <Demo title="Mark as sent" text="Press the button. It squashes, the words turn into a check mark that draws itself, and a small plus one floats off. Press again to see it again." timing="about 0.9 s">
        {({ play }) => <TouchSent calm={calm} play={play} />}
      </Demo>
      <Demo title="Copy a share link" text="The clipboard flips into a check and a small Copied tag slides out, then fades away. Every press plays it." timing="about 0.6 s">
        {({ play }) => <TouchCopy calm={calm} play={play} />}
      </Demo>
      <Demo title="Progress bar step" text="Add points and the bar grows with a little spring, a yellow spark pops at its tip and the numbers count up. When it is full, press again to start over." timing="about 0.7 s a press">
        {({ play }) => <TouchProgress calm={calm} play={play} />}
      </Demo>
      <Demo title="Tab and filter press" text="A soft blue highlight slides to the chip you press, and its number gives a small bump." timing="about 0.35 s">
        {({ play }) => <TouchChips calm={calm} play={play} />}
      </Demo>
      <Demo title="Streak at risk" text="Late in the day the flame takes one slow breath, a gentle line appears, and the button wiggles once. Press the button to see it again." timing="about 1.4 s">
        {({ play }) => <TouchStreakRisk days={6} calm={calm} play={play} />}
      </Demo>
    </>
  );
}
