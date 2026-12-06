"use client";

import { useEffect, useRef, useState } from "react";
import { backdropOf, brightness, clamp01, keepMoving, toRgba, type ShadeAt } from "./dither";
import "@/app/styles/landing-dither-kit.css";

type V3 = [number, number, number];

const norm = (v: V3): V3 => {
  const n = Math.hypot(v[0], v[1], v[2]);
  return [v[0] / n, v[1] / n, v[2] / n];
};

// Camera: orthographic, looking slightly down onto a ground plane (world y up).
const PITCH = 0.42;
const FWD: V3 = [0, -Math.sin(PITCH), -Math.cos(PITCH)];
const UP: V3 = [0, Math.cos(PITCH), -Math.sin(PITCH)];

// Same light as DitherSun (screen space: left, up, toward the viewer), turned into world space.
const LIGHT = (() => {
  const [sx, sy, sz] = norm([-0.52, -0.7, 0.5]);
  return norm([sx, -sy * UP[1] - sz * FWD[1], -sy * UP[2] - sz * FWD[2]]);
})();
const DENSEST = 0.76;

// Scene units: the kit sits on y = 0 and spans roughly x in [-2.9, 2.9].
const CUBE = { x: -2.0, z: 0, s: 0.6, yaw: 0.78 };
const CONE = { x: -0.6, z: 0, h: 1.45, r: 0.58 };
const RING = { x: 0.85, z: 0, R: 0.6, r: 0.21, yaw: -0.55 };
const BALL = { x: 2.2, z: 0.1, r: 0.4 };

// What moves: the cube and the ring turn slowly, the ball bounces.
const motion = { cubeYaw: CUBE.yaw, ringYaw: RING.yaw, ballLift: 0 };
function pose(t: number) {
  motion.cubeYaw = CUBE.yaw + t * 0.45;
  motion.ringYaw = RING.yaw + t * 0.7;
  motion.ballLift = 0.32 * Math.abs(Math.sin(t * 1.6));
}

function sdBox(px: number, py: number, pz: number, b: number, round: number) {
  const qx = Math.abs(px) - b + round;
  const qy = Math.abs(py) - b + round;
  const qz = Math.abs(pz) - b + round;
  const out = Math.hypot(Math.max(qx, 0), Math.max(qy, 0), Math.max(qz, 0));
  return out + Math.min(Math.max(qx, qy, qz), 0) - round;
}

function sdCone(px: number, py: number, pz: number, h: number, r: number) {
  // Cone with base on y = 0 and tip at y = h.
  const q = Math.hypot(px, pz);
  const len = Math.hypot(h, r);
  const side = (q * h + (py - h) * r) / len;
  return Math.max(side, -py);
}

function scene(x: number, y: number, z: number) {
  let d = Infinity;
  {
    const c = Math.cos(motion.cubeYaw);
    const s = Math.sin(motion.cubeYaw);
    const px = x - CUBE.x;
    const pz = z - CUBE.z;
    d = Math.min(d, sdBox(c * px - s * pz, y - CUBE.s, s * px + c * pz, CUBE.s, 0.05));
  }
  d = Math.min(d, sdCone(x - CONE.x, y, z - CONE.z, CONE.h, CONE.r));
  {
    const c = Math.cos(motion.ringYaw);
    const s = Math.sin(motion.ringYaw);
    const px = x - RING.x;
    const pz = z - RING.z;
    const lx = c * px - s * pz;
    const lz = s * px + c * pz;
    const ly = y - RING.R - RING.r;
    // Upright ring: the tube circles in the local x/y plane.
    d = Math.min(d, Math.hypot(Math.hypot(lx, ly) - RING.R, lz) - RING.r);
  }
  d = Math.min(d, Math.hypot(x - BALL.x, y - BALL.r - motion.ballLift, z - BALL.z) - BALL.r);
  return d;
}

function march(o: V3, dir: V3, far: number) {
  let t = 0;
  for (let i = 0; i < 64 && t < far; i++) {
    const d = scene(o[0] + dir[0] * t, o[1] + dir[1] * t, o[2] + dir[2] * t);
    if (d < 0.002) return t;
    t += d;
  }
  return -1;
}

function normalAt(x: number, y: number, z: number): V3 {
  const e = 0.002;
  return norm([
    scene(x + e, y, z) - scene(x - e, y, z),
    scene(x, y + e, z) - scene(x, y - e, z),
    scene(x, y, z + e) - scene(x, y, z - e),
  ]);
}

export function DitherKit() {
  const canvas = useRef<HTMLCanvasElement>(null);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    const c = canvas.current;
    if (!c) return;
    const shade = (): ShadeAt => {
      const ink = toRgba(getComputedStyle(c).color);
      const page = backdropOf(c.parentElement ?? c);
      const lightInk = !!ink && !!page && brightness(ink) > brightness(page);
      const tone = (dark: number) => {
        const d = lightInk ? 1 - dark : dark;
        return (0.16 + 0.84 * Math.pow(d, 1.1)) * DENSEST;
      };
      return (time) => {
        pose(time);
        return (x, y, w, h) => {
        // Fit 6.0 scene units across the box; the ground line sits on the bottom edge.
        const unit = w / 6.0;
        const sx = (x - w / 2) / unit;
        const sy = (h - y) / unit - 0.27;
        const o: V3 = [sx - FWD[0] * 8, sy * UP[1] - FWD[1] * 8, sy * UP[2] - FWD[2] * 8];
        const t = march(o, FWD, 16);
        if (t < 0) return 0;
        const n = normalAt(o[0] + FWD[0] * t, o[1] + FWD[1] * t, o[2] + FWD[2] * t);
        const facing = n[0] * LIGHT[0] + n[1] * LIGHT[1] + n[2] * LIGHT[2];
        return tone(clamp01((1 - facing) / 1.2));
        };
      };
    };
    return keepMoving(c, shade, () => setReady(true));
  }, []);

  return (
    <div className="ld-kitparts" aria-hidden="true">
      <div className="ld-kitparts-art" data-ready={ready ? "" : undefined}>
        <canvas ref={canvas} />
      </div>
    </div>
  );
}
