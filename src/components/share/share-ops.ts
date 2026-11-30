import type { ShareKind } from "@/domain/types";

/** What the menu hands to each panel: which thing is shared, and the shared busy, error and note lines. */
export type ShareOps = {
  kind: ShareKind;
  targetId?: string | null;
  busy: null | "link" | "mate" | "stop";
  setBusy: (b: null | "link" | "mate" | "stop") => void;
  setError: (m: string | null) => void;
  setNote: (m: string | null) => void;
  /** Read the share state again from the server. */
  reload: () => Promise<void>;
};
