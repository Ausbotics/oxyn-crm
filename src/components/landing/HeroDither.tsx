"use client";

import { useEffect, useRef } from "react";
import "@/app/styles/landing-dither.css";

const DOT = 3;
const DOT_SMALL = 2;
const SMALL_BALL = 84;
const FPS = 30;
const MIN_RADIUS = 40;
const CROP = 0.14;
const MIN_SEEN = 0.64;
const TOP_CLEAR = 10;
const TEXT_CLEAR = 16;
const PILL_CLEAR = 24;
const DENSEST = 0.76;
const LIGHT_ANGLE = -2.2;
const PULL = 0.55;
const EASE = 0.45;
const TAU = Math.PI * 2;

const BAYER8 = [
  0, 32, 8, 40, 2, 34, 10, 42, 48, 16, 56, 24, 50, 18, 58, 26, 12, 44, 4, 36, 14, 46, 6, 38, 60, 28, 52, 20, 62, 30, 54,
  22, 3, 35, 11, 43, 1, 33, 9, 41, 51, 19, 59, 27, 49, 17, 57, 25, 15, 47, 7, 39, 13, 45, 5, 37, 63, 31, 55, 23, 61, 29,
  53, 21,
];

const SAMPLES: number[] = [];
for (let j = -6; j <= 6; j++) {
  for (let i = -6; i <= 6; i++) {
    if (i * i + j * j <= 42) SAMPLES.push(i / 6.5, j / 6.5);
  }
}

type Rect = { l: number; t: number; r: number; b: number };
type Keep = Rect & { clear: number };
type Ball = { x: number; y: number; r: number };

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));

function distance(px: number, py: number, r: Rect): number {
  const dx = Math.max(r.l - px, 0, px - r.r);
  const dy = Math.max(r.t - py, 0, py - r.b);
  return Math.sqrt(dx * dx + dy * dy);
}

function place(w: number, h: number, keep: Keep[], cover: Rect | null): Ball | null {
  const cap = clamp(w * 0.13, 56, 200);
  const step = w < 700 ? 4 : 8;
  const yMax = cover ? Math.min(h, cover.t + cap) : h;
  let best: Ball | null = null;
  let bestArea = 0;
  for (let y = MIN_RADIUS + TOP_CLEAR; y <= yMax; y += step) {
    for (let x = w * 0.5; x < w; x += step) {
      let r = Math.min(cap, y - TOP_CLEAR, (w - x) / (1 - 2 * CROP));
      if (!cover) r = Math.min(r, h - y - TOP_CLEAR);
      for (let k = 0; k < keep.length && r >= MIN_RADIUS; k++) r = Math.min(r, distance(x, y, keep[k]) - keep[k].clear);
      if (r < MIN_RADIUS || r * r <= bestArea) continue;
      let seen = 0;
      for (let s = 0; s < SAMPLES.length; s += 2) {
        const px = x + SAMPLES[s] * r;
        const py = y + SAMPLES[s + 1] * r;
        if (px > w || py > h) continue;
        if (cover && px > cover.l && px < cover.r && py > cover.t && py < cover.b) continue;
        seen++;
      }
      const share = seen / (SAMPLES.length / 2);
      if (share < MIN_SEEN) continue;
      const area = share * r * r;
      if (area > bestArea) {
        bestArea = area;
        best = { x, y, r };
      }
    }
  }
  return best;
}

function toRgba(css: string): [number, number, number, number] | null {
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

const brightness = (c: [number, number, number, number]) => 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];

type Stats = { ball: Ball | null; dots: number; frames: number; avgMs: number };

function mountDither(root: HTMLElement, canvas: HTMLCanvasElement): () => void {
  const hero = root.parentElement;
  const ctx = canvas.getContext("2d");
  const littleEndian = new Uint8Array(new Uint32Array([1]).buffer)[0] === 1;
  if (!hero || !ctx || !littleEndian) return () => {};
  return runDither(root, canvas, hero, ctx);
}

function runDither(root: HTMLElement, canvas: HTMLCanvasElement, hero: HTMLElement, ctx: CanvasRenderingContext2D): () => void {
  const calm = window.matchMedia("(prefers-reduced-motion: reduce)");
  const dark = window.matchMedia("(prefers-color-scheme: dark)");
  const mouse = window.matchMedia("(hover: hover) and (pointer: fine)");

  let ball: Ball | null = null;
  let image: ImageData | null = null;
  let pixels = new Uint32Array(0);
  let at = new Uint32Array(0);
  let nx = new Float32Array(0);
  let ny = new Float32Array(0);
  let nz = new Float32Array(0);
  let level = new Float32Array(0);
  let originX = 0;
  let originY = 0;
  let span = 1;

  let ink = 0x6ba05a2c;
  let inkIsLight = false;
  let lx = 0;
  let ly = 0;
  let settled = false;
  let pointerOn = false;
  let pointerX = 0;
  let pointerY = 0;

  let clock = 0;
  let lastTick = 0;
  let raf = 0;
  let resizeTimer = 0;
  let onScreen = false;
  let ready = false;
  let disposed = false;
  const stats: Stats = { ball: null, dots: 0, frames: 0, avgMs: 0 };
  if (process.env.NODE_ENV !== "production") (window as unknown as { __heroDither?: Stats }).__heroDither = stats;

  function readInk() {
    const c = toRgba(getComputedStyle(canvas).color);
    if (!c) return;
    ink = ((c[3] << 24) | (c[2] << 16) | (c[1] << 8) | c[0]) >>> 0;
    const page = toRgba(getComputedStyle(hero.closest(".landing") ?? document.body).backgroundColor);
    inkIsLight = page ? brightness(c) > brightness(page) : dark.matches;
  }

  function obstacles(box: DOMRect, screen: HTMLElement | null): Keep[] {
    const keep: Keep[] = [];
    const add = (r: DOMRect, clear: number) => {
      if (r.width < 2 || r.height < 2) return;
      keep.push({ l: r.left - box.left, t: r.top - box.top, r: r.right - box.left, b: r.bottom - box.top, clear });
    };
    const outside = (el: Element) => !root.contains(el) && !screen?.contains(el);
    const walker = document.createTreeWalker(hero, NodeFilter.SHOW_TEXT);
    const range = document.createRange();
    for (let node = walker.nextNode(); node; node = walker.nextNode()) {
      const parent = node.parentElement;
      if (!parent || !node.nodeValue?.trim() || !outside(parent)) continue;
      range.selectNodeContents(node);
      for (const r of range.getClientRects()) add(r, TEXT_CLEAR);
    }
    for (const el of hero.querySelectorAll("a, button")) {
      if (outside(el)) add(el.getBoundingClientRect(), TEXT_CLEAR);
    }
    for (const el of hero.querySelectorAll("h1 *")) {
      const fill = getComputedStyle(el).backgroundColor;
      if (fill !== "transparent" && fill !== "rgba(0, 0, 0, 0)") add(el.getBoundingClientRect(), PILL_CLEAR);
    }
    return keep;
  }

  function build() {
    const box = hero.getBoundingClientRect();
    const w = box.width;
    const h = box.height;
    if (w < 1 || h < 1) return;
    originX = box.left + window.scrollX;
    originY = box.top + window.scrollY;
    span = Math.max(360, w * 0.5);

    const screen = hero.querySelector<HTMLElement>(".ld-film-screen") ?? hero.querySelector<HTMLElement>("video");
    let cover: Rect | null = null;
    if (screen) {
      const r = screen.getBoundingClientRect();
      cover = { l: r.left - box.left, t: r.top - box.top, r: r.right - box.left, b: r.bottom - box.top };
    }

    ball = place(w, h, obstacles(box, screen), cover);
    stats.ball = ball;
    if (!ball) {
      image = null;
      canvas.width = canvas.height = 0;
      stats.dots = 0;
      return;
    }

    const dpr = window.devicePixelRatio || 1;
    const cell = Math.max(1, Math.round((ball.r < SMALL_BALL ? DOT_SMALL : DOT) * dpr)) / dpr;
    const x0 = Math.floor((ball.x - ball.r) / cell);
    const y0 = Math.floor((ball.y - ball.r) / cell);
    const cols = Math.ceil((ball.x + ball.r) / cell) - x0;
    const rows = Math.ceil((ball.y + ball.r) / cell) - y0;
    canvas.width = cols;
    canvas.height = rows;
    canvas.style.left = `${x0 * cell}px`;
    canvas.style.top = `${y0 * cell}px`;
    canvas.style.width = `${cols * cell}px`;
    canvas.style.height = `${rows * cell}px`;
    image = ctx.createImageData(cols, rows);
    pixels = new Uint32Array(image.data.buffer);

    const total = cols * rows;
    at = new Uint32Array(total);
    nx = new Float32Array(total);
    ny = new Float32Array(total);
    nz = new Float32Array(total);
    level = new Float32Array(total);
    let n = 0;
    for (let y = 0; y < rows; y++) {
      const v = ((y0 + y + 0.5) * cell - ball.y) / ball.r;
      for (let x = 0; x < cols; x++) {
        const u = ((x0 + x + 0.5) * cell - ball.x) / ball.r;
        const q = u * u + v * v;
        if (q > 1) continue;
        at[n] = y * cols + x;
        nx[n] = u;
        ny[n] = v;
        nz[n] = Math.sqrt(1 - q);
        level[n] = (BAYER8[((y0 + y) & 7) * 8 + ((x0 + x) & 7)] + 0.5) / 64;
        n++;
      }
    }
    stats.dots = n;
  }

  function draw(t: number, dt: number) {
    if (!image || !ball) return;
    const started = performance.now();

    const angle = LIGHT_ANGLE + 0.42 * Math.sin((TAU * t) / 31);
    const reach = 0.7 + 0.07 * Math.sin((TAU * t) / 19 + 1);
    let tx = Math.cos(angle) * reach;
    let ty = Math.sin(angle) * reach;
    if (pointerOn) {
      let px = (pointerX - originX - ball.x) / span;
      let py = (pointerY - originY - ball.y) / span;
      const far = Math.hypot(px, py);
      if (far > 1) {
        px /= far;
        py /= far;
      }
      tx += (px * 0.86 - tx) * PULL;
      ty += (py * 0.86 - ty) * PULL;
    }
    const k = settled ? 1 - Math.exp(-dt / EASE) : 1;
    settled = true;
    lx += (tx - lx) * k;
    ly += (ty - ly) * k;
    const flat = Math.hypot(lx, ly);
    if (flat > 0.88) {
      lx *= 0.88 / flat;
      ly *= 0.88 / flat;
    }
    const lz = Math.sqrt(1 - lx * lx - ly * ly);

    const count = stats.dots;
    for (let j = 0; j < count; j++) {
      const z = nz[j];
      const facing = nx[j] * lx + ny[j] * ly + z * lz;
      const rim = 1 - z;
      let density: number;
      if (inkIsLight) {
        const lit = facing > 0 ? facing : 0;
        density = 0.05 + 0.9 * lit * Math.pow(lit, 0.3) + 0.2 * rim * rim * rim * rim;
      } else {
        const shade = facing > 0 ? 1 - facing : 1 + 0.32 * facing * rim;
        density = 0.9 * shade * Math.pow(shade, 0.22) + 0.34 * rim * rim * rim * rim * rim;
      }
      pixels[at[j]] = (density < DENSEST ? density : DENSEST) > level[j] ? ink : 0;
    }
    ctx.putImageData(image, 0, 0);

    if (!ready) {
      ready = true;
      root.setAttribute("data-ready", "");
    }
    const ms = performance.now() - started;
    stats.frames++;
    stats.avgMs = stats.frames === 1 ? ms : stats.avgMs * 0.95 + ms * 0.05;
  }

  function tick(now: number) {
    raf = requestAnimationFrame(tick);
    const elapsed = now - lastTick;
    if (elapsed < 1000 / FPS - 2) return;
    lastTick = now;
    const dt = Math.min(elapsed, 120) / 1000;
    clock += dt;
    draw(clock, dt);
  }

  function sync() {
    const run = !disposed && onScreen && !document.hidden && !calm.matches && image !== null;
    if (run && !raf) {
      lastTick = performance.now();
      raf = requestAnimationFrame(tick);
    } else if (!run && raf) {
      cancelAnimationFrame(raf);
      raf = 0;
    }
  }

  function rebuild() {
    if (disposed) return;
    build();
    draw(clock, 0);
    sync();
  }

  function onResize() {
    window.clearTimeout(resizeTimer);
    resizeTimer = window.setTimeout(rebuild, 140);
  }

  function onTheme() {
    readInk();
    if (!raf) draw(clock, 0);
  }

  function onPointerMove(e: PointerEvent) {
    if (e.pointerType !== "mouse" || !mouse.matches) return;
    pointerOn = true;
    pointerX = e.pageX;
    pointerY = e.pageY;
  }
  function onPointerGone() {
    pointerOn = false;
  }

  readInk();
  build();
  draw(clock, 0);

  let firstResize = true;
  const resizes = new ResizeObserver(() => {
    if (firstResize) firstResize = false;
    else onResize();
  });
  resizes.observe(hero);
  const sights = new IntersectionObserver((entries) => {
    onScreen = entries[entries.length - 1].isIntersecting;
    sync();
  });
  sights.observe(hero);
  const themes = new MutationObserver(onTheme);
  themes.observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme", "class", "style"] });
  dark.addEventListener("change", onTheme);
  calm.addEventListener("change", sync);
  document.addEventListener("visibilitychange", sync);
  window.addEventListener("pointermove", onPointerMove, { passive: true });
  document.documentElement.addEventListener("pointerleave", onPointerGone);
  window.addEventListener("blur", onPointerGone);
  document.fonts?.ready.then(() => !disposed && onResize());

  return () => {
    disposed = true;
    if (raf) cancelAnimationFrame(raf);
    raf = 0;
    window.clearTimeout(resizeTimer);
    resizes.disconnect();
    sights.disconnect();
    themes.disconnect();
    dark.removeEventListener("change", onTheme);
    calm.removeEventListener("change", sync);
    document.removeEventListener("visibilitychange", sync);
    window.removeEventListener("pointermove", onPointerMove);
    document.documentElement.removeEventListener("pointerleave", onPointerGone);
    window.removeEventListener("blur", onPointerGone);
    root.removeAttribute("data-ready");
  };
}

export function HeroDither() {
  const root = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    if (!root.current || !canvas.current) return;
    return mountDither(root.current, canvas.current);
  }, []);

  return (
    <div ref={root} className="ld-dither" aria-hidden="true">
      <canvas ref={canvas} />
    </div>
  );
}
