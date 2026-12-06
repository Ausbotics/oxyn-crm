"use client";

import { useEffect, useRef, useState } from "react";
import { backdropOf, brightness, clamp01, keepMoving, toRgba, type ShadeAt } from "./dither";
import "@/app/styles/landing-dither-followup.css";

// Same light as DitherSun: from the upper left, a little towards the viewer.
const LIGHT = (() => {
  const v = [-0.52, -0.7, 0.5];
  const n = Math.hypot(v[0], v[1], v[2]);
  return v.map((c) => c / n) as [number, number, number];
})();
const DENSEST = 0.76;

// A ring (torus) seen from slightly above, rolled a touch: the day's list coming round again.
const RING = 0.72;
const TUBE = 0.25;
const TILT = 0.78;
const ROLL = -0.22;
const STEPS = 40;

// The ring wobbles slowly: tilt and roll sway a little around their resting angles.
let ct = Math.cos(TILT);
let st = Math.sin(TILT);
let cr = Math.cos(ROLL);
let sr = Math.sin(ROLL);
function pose(t: number) {
  const tilt = TILT + 0.16 * Math.sin(t * 0.55);
  const roll = ROLL + 0.2 * Math.sin(t * 0.38 + 1.1);
  ct = Math.cos(tilt);
  st = Math.sin(tilt);
  cr = Math.cos(roll);
  sr = Math.sin(roll);
}

// World -> ring space: undo the roll (about z), then the tilt (about x).
function toRing(x: number, y: number, z: number): [number, number, number] {
  const x1 = cr * x + sr * y;
  const y1 = -sr * x + cr * y;
  return [x1, ct * y1 + st * z, -st * y1 + ct * z];
}

// Ring space -> world, for normals.
function toWorld(x: number, y: number, z: number): [number, number, number] {
  const y1 = ct * y - st * z;
  const z1 = st * y + ct * z;
  return [cr * x - sr * y1, sr * x + cr * y1, z1];
}

// The ring's on-screen extent, so it can be fitted to the box without clipping.
const EXTENT = (() => {
  let l = 0;
  let r = 0;
  let t = 0;
  let b = 0;
  for (let i = 0; i < 96; i++) {
    for (let j = 0; j < 48; j++) {
      const a = (i / 96) * Math.PI * 2;
      const c = (j / 48) * Math.PI * 2;
      const k = RING + TUBE * Math.cos(c);
      const [x, y] = toWorld(k * Math.cos(a), TUBE * Math.sin(c), k * Math.sin(a));
      l = Math.min(l, x);
      r = Math.max(r, x);
      t = Math.min(t, y);
      b = Math.max(b, y);
    }
  }
  return { cx: (l + r) / 2, cy: (t + b) / 2, w: r - l, h: b - t };
})();

function ringDistance(x: number, y: number, z: number): number {
  const [px, py, pz] = toRing(x, y, z);
  const q = Math.hypot(px, pz) - RING;
  return Math.hypot(q, py) - TUBE;
}

export function DitherFollowUp() {
  const canvas = useRef<HTMLCanvasElement>(null);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    const c = canvas.current;
    if (!c) return;
    const shade = (): ShadeAt => {
      const ink = toRgba(getComputedStyle(c).color);
      const page = backdropOf(c.parentElement ?? c);
      const lightInk = !!ink && !!page && brightness(ink) > brightness(page);
      return (time) => {
        pose(time);
        return (x, y, w, h) => {
        // A little margin, so the wobble never clips at the edge.
        const s = Math.min(w / EXTENT.w, h / EXTENT.h) * 0.86;
        const u = (x - w / 2) / s + EXTENT.cx;
        const v = (y - h / 2) / s + EXTENT.cy;
        let z = 1.2;
        let hit = false;
        for (let i = 0; i < STEPS; i++) {
          const d = ringDistance(u, v, z);
          if (d < 0.002) {
            hit = true;
            break;
          }
          z -= d;
          if (z < -1.2) break;
        }
        if (!hit) return 0;
        const [px, py, pz] = toRing(u, v, z);
        const k = Math.hypot(px, pz) || 1;
        const nx = px - (px / k) * RING;
        const nz = pz - (pz / k) * RING;
        const nl = Math.hypot(nx, py, nz) || 1;
        const [wx, wy, wz] = toWorld(nx / nl, py / nl, nz / nl);
        const facing = wx * LIGHT[0] + wy * LIGHT[1] + wz * LIGHT[2];
        // The inside of the ring sits in its own shade.
        const inner = clamp01((RING - k) / TUBE);
        const dark = clamp01((1 - facing) / 1.2 + inner * 0.18);
        const t = lightInk ? 1 - dark : dark;
        return (0.16 + 0.84 * Math.pow(t, 1.1)) * DENSEST;
        };
      };
    };
    return keepMoving(c, shade, () => setReady(true));
  }, []);

  return (
    <div className="ld-fu-ring" data-ready={ready ? "" : undefined} aria-hidden="true">
      <canvas ref={canvas} />
    </div>
  );
}
