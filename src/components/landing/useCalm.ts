"use client";

import { useReducedMotion } from "motion/react";
import { useEffect, useState } from "react";

export function useCalm(): boolean {
  const reduce = useReducedMotion();
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);
  return mounted && Boolean(reduce);
}
