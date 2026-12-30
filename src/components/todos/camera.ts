/**
 * The board's camera. World units are percent of the board's width (CSS cqw), the unit note positions are saved in.
 * x and y are the world point at the board's top left corner; z is the zoom. `w` is always the board's width in px.
 */
export type Camera = { x: number; y: number; z: number };
export type Point = { x: number; y: number };

/** Keep in step with .td-canvas .td-note's width in todos.css. */
export const NOTE_W = 22;
/** How wide a note is on screen when the board opens, on any screen size. */
const NOTE_PX = 240;
const MARGIN = 4;

/** The zoom at which a note is a comfortable reading size. */
export const readingZoom = (w: number): number => NOTE_PX / ((NOTE_W / 100) * w);

const pxPerUnit = (cam: Camera, w: number) => (cam.z * w) / 100;

/** The world point under a spot on the board (px from its top left corner). */
export function toWorld(cam: Camera, w: number, p: Point): Point {
  const k = pxPerUnit(cam, w);
  return { x: cam.x + p.x / k, y: cam.y + p.y / k };
}

/** Move the view by px: a positive dx shows what is further right. */
export function panBy(cam: Camera, w: number, dx: number, dy: number): Camera {
  const k = pxPerUnit(cam, w);
  return { ...cam, x: cam.x + dx / k, y: cam.y + dy / k };
}

/** Zoom by a factor, keeping the world point under `p` where it is. */
export function zoomAt(cam: Camera, w: number, p: Point, factor: number): Camera {
  const base = readingZoom(w);
  const z = Math.min(base * 4, Math.max(base * 0.15, cam.z * factor));
  const fixed = toWorld(cam, w, p);
  const k = (z * w) / 100;
  return { x: fixed.x - p.x / k, y: fixed.y - p.y / k, z };
}

/** A note in the middle of the board, or from its top if it is too tall to fit. `h` is the board's height in px, `noteH` the note's in world units. */
export function centerOn(note: Point, noteH: number, w: number, h: number): Camera {
  const z = readingZoom(w);
  const seen = { x: 100 / z, y: ((h / w) * 100) / z };
  return { x: note.x + NOTE_W / 2 - seen.x / 2, y: note.y - Math.max(MARGIN, (seen.y - noteH) / 2), z };
}

/** Where the board opens for someone with no notes of their own: today's notes, or the next day that has any, or else the last. */
export function openingView(notes: (Point & { day: string })[], today: string, w: number): Camera {
  const z = readingZoom(w);
  const days = notes.map((n) => n.day).sort();
  const day = days.find((d) => d >= today) ?? days.at(-1);
  const on = notes.filter((n) => n.day === day);
  if (on.length === 0) return { x: 0, y: 0, z };
  const left = Math.min(...on.map((n) => n.x));
  const width = Math.max(...on.map((n) => n.x)) + NOTE_W - left;
  const seen = 100 / z;
  return { x: width + 2 * MARGIN <= seen ? left - (seen - width) / 2 : left - MARGIN, y: Math.min(...on.map((n) => n.y)) - MARGIN, z };
}
