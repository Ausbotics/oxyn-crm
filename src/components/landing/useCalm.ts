"use client";

import { useReducedMotion } from "motion/react";
import { useEffect, useState } from "react";

/**
 * True when the visitor asked for less motion. It is false during the first render (the server cannot know),
 * then updates right after the page loads, so the server HTML and the first browser render always match.
 */
export function useCalm(): boolean {
  const reduce = useReducedMotion();
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);
  return mounted && Boolean(reduce);
}
