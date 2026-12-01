/**
 * Tiny WebAudio synth for subtle UI sounds. No React, safe to import from client code.
 * Everything is off until setSoundsEnabled(true) is called, and every call is wrapped so it never throws.
 */

export type SoundName = "notify" | "success" | "levelup";

/** Any sound is skipped if another played less than this many ms ago, so cues never stack into a jingle. */
const THROTTLE_MS = 700;

let enabled = false;
let ctx: AudioContext | null = null;
let lastPlayed = 0;

export function setSoundsEnabled(on: boolean): void {
  enabled = on;
}

export function soundsEnabled(): boolean {
  return enabled;
}

/** One shared AudioContext, created on first use (only from playSound, which runs after a user gesture). */
function audio(): AudioContext | null {
  if (ctx) return ctx;
  if (typeof window === "undefined") return null;
  const Ctor = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!Ctor) return null;
  ctx = new Ctor();
  return ctx;
}

type ToneOpts = {
  freq: number;
  /** Frequency the tone sweeps to over its length (optional). */
  sweepTo?: number;
  start: number;
  dur: number;
  peak: number;
  attack?: number;
  type?: OscillatorType;
};

/** One short tone with a quick attack and a linear fade to silence. Peak gain is capped by the caller. */
function tone(c: AudioContext, o: ToneOpts) {
  const t0 = c.currentTime + o.start;
  const osc = c.createOscillator();
  const gain = c.createGain();
  osc.type = o.type ?? "sine";
  osc.frequency.setValueAtTime(o.freq, t0);
  if (o.sweepTo !== undefined) osc.frequency.exponentialRampToValueAtTime(o.sweepTo, t0 + o.dur);
  const attack = o.attack ?? 0.02;
  gain.gain.setValueAtTime(0.0001, t0);
  gain.gain.exponentialRampToValueAtTime(o.peak, t0 + attack);
  gain.gain.exponentialRampToValueAtTime(0.0001, t0 + o.dur);
  const soft = c.createBiquadFilter();
  soft.type = "lowpass";
  soft.frequency.value = 2200;
  osc.connect(gain).connect(soft).connect(c.destination);
  osc.start(t0);
  osc.stop(t0 + o.dur + 0.02);
}

const SEQUENCES: Record<SoundName, { freqs: number[]; gap: number; dur: number; peak: number }> = {
  // Two soft notes for a new notification.
  notify: { freqs: [660, 880], gap: 0.13, dur: 0.28, peak: 0.035 },
  // A small rising pair for a goal done or an email marked sent.
  success: { freqs: [587, 784], gap: 0.1, dur: 0.22, peak: 0.035 },
  // A gentle three-note lift for a level-up or a prize.
  levelup: { freqs: [523, 659, 784], gap: 0.11, dur: 0.26, peak: 0.04 },
};

function render(c: AudioContext, name: SoundName) {
  const seq = SEQUENCES[name];
  seq.freqs.forEach((f, i) => tone(c, { freq: f, start: i * seq.gap, dur: seq.dur, peak: seq.peak }));
}

/** Plays a short sound. No-op when sounds are off, when WebAudio is missing, or when another sound played under 700ms ago. */
export function playSound(name: SoundName): void {
  if (!enabled) return;
  try {
    const now = Date.now();
    if (now - lastPlayed < THROTTLE_MS) return;
    lastPlayed = now;

    const c = audio();
    if (!c) return;
    if (c.state === "suspended") void c.resume().catch(() => {});
    render(c, name);
  } catch {
    /* sound is a nicety */
  }
}
