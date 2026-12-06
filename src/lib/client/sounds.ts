export type SoundName = "notify" | "success" | "levelup";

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
  sweepTo?: number;
  start: number;
  dur: number;
  peak: number;
  attack?: number;
  type?: OscillatorType;
};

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
  notify: { freqs: [660, 880], gap: 0.13, dur: 0.28, peak: 0.035 },
  success: { freqs: [587, 784], gap: 0.1, dur: 0.22, peak: 0.035 },
  levelup: { freqs: [523, 659, 784], gap: 0.11, dur: 0.26, peak: 0.04 },
};

function render(c: AudioContext, name: SoundName) {
  const seq = SEQUENCES[name];
  seq.freqs.forEach((f, i) => tone(c, { freq: f, start: i * seq.gap, dur: seq.dur, peak: seq.peak }));
}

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
  }
}
