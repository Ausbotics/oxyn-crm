"use client";

import { useEffect, useState } from "react";

/** The current time in the viewer's own time zone. Null on the server and until the page has loaded in the browser. */
export function useNow(): Date | null {
  const [now, setNow] = useState<Date | null>(null);
  useEffect(() => {
    setNow(new Date());
    // Keep "hours left" and "today" fresh if the page stays open.
    const id = setInterval(() => setNow(new Date()), 5 * 60_000);
    return () => clearInterval(id);
  }, []);
  return now;
}
