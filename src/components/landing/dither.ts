export const DOT = 3;

export const BAYER8 = [
  0, 32, 8, 40, 2, 34, 10, 42, 48, 16, 56, 24, 50, 18, 58, 26, 12, 44, 4, 36, 14, 46, 6, 38, 60, 28, 52, 20, 62, 30, 54,
  22, 3, 35, 11, 43, 1, 33, 9, 41, 51, 19, 59, 27, 49, 17, 57, 25, 15, 47, 7, 39, 13, 45, 5, 37, 63, 31, 55, 23, 61, 29,
  53, 21,
];

export type Rgba = [number, number, number, number];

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

export function backdropOf(el: Element): Rgba | null {
  for (let n: Element | null = el; n; n = n.parentElement) {
    const c = toRgba(getComputedStyle(n).backgroundColor);
    if (c && c[3] > 200) return c;
  }
  return null;
}

export type Shade = (x: number, y: number, w: number, h: number) => number;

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

export function keepPainted(canvas: HTMLCanvasElement, shade: () => Shade, onReady?: () => void): () => void {
  let frame = 0;
  let width = -1;
  let height = -1;
  const redraw = (force = false) => {
    const box = canvas.parentElement?.getBoundingClientRect();
    if (!box) return;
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

/** A shade that changes over time; `t` is seconds since the art started moving. */
export type ShadeAt = (t: number) => Shade;

const MOVE_FPS = 24;

/**
 * Like keepPainted, but repaints `shade(t)` as time passes. It only runs while the art is on screen
 * and the tab is visible; with reduced motion it paints a single still frame at `stillAt`.
 */
export function keepMoving(canvas: HTMLCanvasElement, shade: () => ShadeAt, onReady?: () => void, stillAt = 0): () => void {
  let current = shade();
  let raf = 0;
  let last = 0;
  let clock = stillAt;
  let onScreen = false;
  let disposed = false;
  let readied = false;
  const calm = window.matchMedia("(prefers-reduced-motion: reduce)");

  const draw = () => {
    paint(canvas, current(clock));
    if (!readied) {
      readied = true;
      onReady?.();
    }
  };
  const tick = (now: number) => {
    raf = requestAnimationFrame(tick);
    const elapsed = now - last;
    if (elapsed < 1000 / MOVE_FPS - 2) return;
    last = now;
    clock += Math.min(elapsed, 120) / 1000;
    draw();
  };
  const sync = () => {
    cancelAnimationFrame(raf);
    raf = 0;
    if (disposed) return;
    if (onScreen && !document.hidden && !calm.matches) {
      last = performance.now();
      raf = requestAnimationFrame(tick);
    } else {
      if (calm.matches) clock = stillAt;
      requestAnimationFrame(draw);
    }
  };
  const rebuild = () => {
    current = shade();
    sync();
  };

  const sights = new IntersectionObserver((entries) => {
    onScreen = entries.some((e) => e.isIntersecting);
    sync();
  }, { rootMargin: "120px 0px" });
  sights.observe(canvas.parentElement ?? canvas);
  const ro = new ResizeObserver(() => requestAnimationFrame(draw));
  if (canvas.parentElement) ro.observe(canvas.parentElement);
  const scheme = window.matchMedia("(prefers-color-scheme: dark)");
  scheme.addEventListener("change", rebuild);
  const mo = new MutationObserver(rebuild);
  mo.observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme", "class", "style"] });
  calm.addEventListener("change", sync);
  document.addEventListener("visibilitychange", sync);
  requestAnimationFrame(draw);

  return () => {
    disposed = true;
    cancelAnimationFrame(raf);
    sights.disconnect();
    ro.disconnect();
    mo.disconnect();
    scheme.removeEventListener("change", rebuild);
    calm.removeEventListener("change", sync);
    document.removeEventListener("visibilitychange", sync);
  };
}
