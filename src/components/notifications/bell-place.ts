export type PanelPos = { top: number; left: number };

/** Where the bell's panel goes: beside the button on wide screens, under it on narrow ones. */
export function panelPosition(r: DOMRect, vw: number, vh: number): PanelPos {
  const w = Math.min(380, vw - 24);
  const wide = vw > 960;
  const left = wide ? Math.min(r.right + 10, vw - w - 12) : Math.max(12, Math.min(r.left, vw - w - 12));
  const top = wide ? Math.max(12, Math.min(r.top, vh - 440)) : r.bottom + 8;
  return { top, left };
}
