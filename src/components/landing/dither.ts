/*
 * The landing page's dot pictures that do not move (DitherEdge, DitherSun). They share the hero ball's look:
 * crisp square dots switched on by an 8x8 Bayer pattern, one canvas pixel per dot, scaled up without smoothing.
 * Each picture is a "shade" function: how dense the dots are (0 to 1) at a point in CSS pixels. It is drawn
 * once, and again when the box changes size or the page switches between light and dark.
 */

/** Dot size in CSS pixels, as in the hero ball (snapped to whole device pixels). */
export const DOT = 3;

/** 8x8 Bayer matrix: the order in which the dots of each 8x8 tile switch on as the shade gets denser. */
export const BAYER8 = [
  0, 32, 8, 40, 2, 34, 10, 42, 48, 16, 56, 24, 50, 18, 58, 26, 12, 44, 4, 36, 14, 46, 6, 38, 60, 28, 52, 20, 62, 30, 54,
  22, 3, 35, 11, 43, 1, 33, 9, 41, 51, 19, 59, 27, 49, 17, 57, 25, 15, 47, 7, 39, 13, 45, 5, 37, 63, 31, 55, 23, 61, 29,
  53, 21,
];

export type Rgba = [number, number, number, number];

/** Reads a CSS colour (any syntax the browser understands) as red, green, blue, alpha (0 to 255 each). */
export function toRgba(css: string): Rgba | null {
  const probe = document.createElement("canvas");
  probe.width = probe.height = 1;
  const ctx = probe.getContext("2d");
  if (!ctx) return null;
  ctx.fillStyle = "#010203";
  ctx.fillStyle = css;
  if (ctx.fillStyle === "#010203") return null;
  ctx.fillRect(0, 0, 1, 1);
  const [r, g, b, a] = ctx.getImageData(0, 0, 1, 1).data;
  return [r, g, b, a];
}

export const brightness = (c: Rgba) => 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];

/** The first solid background behind an element (its own, or the nearest parent's). */
export function backdropOf(el: Element): Rgba | null {
  for (let n: Element | null = el; n; n = n.parentElement) {
    const c = toRgba(getComputedStyle(n).backgroundColor);
    if (c && c[3] > 200) return c;
  }
  return null;
}

/** How dense the dots are at (x, y) in a w by h box, CSS pixels, 0 to 1. */
export type Shade = (x: number, y: number, w: number, h: number) => number;

/**
 * Draws a shade on a canvas the size of its parent box, in the canvas's own text colour. The canvas is sized
 * to whole dots; CSS places it (an edge sits on the bottom of its box, so the last row meets what is below).
 */
export function paint(canvas: HTMLCanvasElement, shade: Shade): void {
  const box = canvas.parentElement?.getBoundingClientRect();
  const ctx = canvas.getContext("2d");
  if (!box || !ctx || box.width < 1 || box.height < 1) return;
  const dpr = window.devicePixelRatio || 1;
  const cell = Math.max(1, Math.round(DOT * dpr)) / dpr;
  const cols = Math.ceil(box.width / cell);
  const rows = Math.ceil(box.height / cell);
  canvas.width = cols;
  canvas.height = rows;
  canvas.style.width = `${cols * cell}px`;
  canvas.style.height = `${rows * cell}px`;
  const ink = toRgba(getComputedStyle(canvas).color);
  if (!ink) return;
  const img = ctx.createImageData(cols, rows);
  const px = new Uint32Array(img.data.buffer);
  // Pixels are written as 32-bit numbers in the byte order every current device uses (little end first).
  const on = ((ink[3] << 24) | (ink[2] << 16) | (ink[1] << 8) | ink[0]) >>> 0;
  const w = cols * cell;
  const h = rows * cell;
  for (let y = 0; y < rows; y++) {
    const cy = (y + 0.5) * cell;
    const row = (y & 7) * 8;
    for (let x = 0; x < cols; x++) {
      const d = shade((x + 0.5) * cell, cy, w, h);
      if (d > 0 && d * 64 > BAYER8[row + (x & 7)] + 0.5) px[y * cols + x] = on;
    }
  }
  ctx.putImageData(img, 0, 0);
}

/** Paints now and whenever the box is resized or the colour scheme changes. Returns the clean-up. */
export function keepPainted(canvas: HTMLCanvasElement, shade: () => Shade, onReady?: () => void): () => void {
  let frame = 0;
  let width = -1;
  let height = -1;
  const redraw = (force = false) => {
    const box = canvas.parentElement?.getBoundingClientRect();
    if (!box) return;
    // Height-only changes from the browser's address bar are ignored; anything else repaints.
    if (!force && Math.abs(box.width - width) < 1 && Math.abs(box.height - height) < 1) return;
    width = box.width;
    height = box.height;
    cancelAnimationFrame(frame);
    frame = requestAnimationFrame(() => {
      paint(canvas, shade());
      onReady?.();
    });
  };
  redraw(true);
  const ro = new ResizeObserver(() => redraw());
  if (canvas.parentElement) ro.observe(canvas.parentElement);
  const scheme = window.matchMedia("(prefers-color-scheme: dark)");
  const onScheme = () => redraw(true);
  scheme.addEventListener("change", onScheme);
  // The page's own light/dark switch sets data-theme on <html>.
  const mo = new MutationObserver(() => redraw(true));
  mo.observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme", "class", "style"] });
  return () => {
    cancelAnimationFrame(frame);
    ro.disconnect();
    mo.disconnect();
    scheme.removeEventListener("change", onScheme);
  };
}

export const clamp01 = (v: number) => (v < 0 ? 0 : v > 1 ? 1 : v);
export const smooth = (a: number, b: number, v: number) => {
  const t = clamp01((v - a) / (b - a));
  return t * t * (3 - 2 * t);
};
