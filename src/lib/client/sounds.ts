/**
 * Tiny WebAudio synth for subtle UI sounds. No React, safe to import from client code.
 * Everything is off until setSoundsEnabled(true) is called, and every call is wrapped so it never throws.
 */

export type SoundName = "click" | "notify" | "success" | "pop" | "levelup";

/** Same sound name is ignored if it played less than this many ms ago. */
const THROTTLE_MS = 60;

let enabled = false;
let ctx: AudioContext | null = null;
const lastPlayed: Partial<Record<SoundName, number>> = {};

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
  const attack = o.attack ?? 0.008;
  gain.gain.setValueAtTime(0.0001, t0);
  gain.gain.exponentialRampToValueAtTime(o.peak, t0 + attack);
  gain.gain.exponentialRampToValueAtTime(0.0001, t0 + o.dur);
  osc.connect(gain).connect(c.destination);
  osc.start(t0);
  osc.stop(t0 + o.dur + 0.02);
}

const SEQUENCES: Record<Exclude<SoundName, "click" | "pop">, { freqs: number[]; gap: number; dur: number; peak: number }> = {
  // Two soft notes, like the bell chime in BellMenu.
  notify: { freqs: [660, 880], gap: 0.12, dur: 0.25, peak: 0.06 },
  // Three tight rising notes.
  success: { freqs: [523, 659, 784], gap: 0.08, dur: 0.14, peak: 0.06 },
  // Gentle four-note arpeggio.
  levelup: { freqs: [523, 659, 784, 1047], gap: 0.09, dur: 0.2, peak: 0.06 },
};

function render(c: AudioContext, name: SoundName) {
  switch (name) {
    case "click":
      // Dry, crisp tick: a short triangle blip at 1.8kHz with a very fast decay.
      tone(c, { freq: 1800, start: 0, dur: 0.025, peak: 0.045, attack: 0.002, type: "triangle" });
      return;
    case "pop":
      tone(c, { freq: 500, sweepTo: 900, start: 0, dur: 0.06, peak: 0.06, attack: 0.005 });
      return;
    default: {
      const seq = SEQUENCES[name];
      seq.freqs.forEach((f, i) => tone(c, { freq: f, start: i * seq.gap, dur: seq.dur, peak: seq.peak }));
    }
  }
}

/** Plays a short sound. No-op when sounds are off, when WebAudio is missing, or when the same sound played under 60ms ago. */
export function playSound(name: SoundName): void {
  if (!enabled) return;
  try {
    const now = Date.now();
    const last = lastPlayed[name];
    if (last !== undefined && now - last < THROTTLE_MS) return;
    lastPlayed[name] = now;

    const c = audio();
    if (!c) return;
    if (c.state === "suspended") void c.resume().catch(() => {});
    render(c, name);
  } catch {
    /* sound is a nicety */
  }
}
