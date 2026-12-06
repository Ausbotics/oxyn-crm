import type { ShareKind } from "@/domain/types";

export type ShareOps = {
  kind: ShareKind;
  targetId?: string | null;
  busy: null | "link" | "mate" | "stop";
  setBusy: (b: null | "link" | "mate" | "stop") => void;
  setError: (m: string | null) => void;
  setNote: (m: string | null) => void;
  reload: () => Promise<void>;
};
