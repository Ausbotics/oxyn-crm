"use client";

import { useEffect, useState } from "react";
import { commit, readOnce } from "./store";

const key = (u: string) => `touch:held:${u}`;

/** On the Leads page: a lead that became "held by you" since this browser last looked gets an orange stamp that thumps down. */
export function HeldMark({ userId, id }: { userId: string; id: string }) {
  const [on, setOn] = useState(false);
  useEffect(() => {
    const stored = readOnce<string[]>(key(userId));
    if (stored === null || stored.includes(id)) return;
    setOn(true);
    const t = window.setTimeout(() => setOn(false), 3200);
    return () => window.clearTimeout(t);
  }, [userId, id]);
  if (!on) return null;
  return (
    <span className="tt-stamp" role="status">
      Held by you
    </span>
  );
}

/** Goes after the list: remembers which leads you hold, once every row has checked. */
export function HeldSeen({ userId, ids }: { userId: string; ids: string[] }) {
  const sig = ids.join("|");
  useEffect(() => {
    commit(key(userId), ids);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [userId, sig]);
  return null;
}
