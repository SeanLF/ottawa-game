import { out as door } from "../sound/out.ts";
const LOUD = 0.5, CLEAR = 20000;
/** From where a sound comes: how far to the left, how many metres away, and at how many metres it is half as loud. */
export interface Way { left: number; far: number; reach?: number }
/** With `?still` in the address nothing sounds. */
export const silent = (): boolean => new URLSearchParams(location.search).has("still");
/** One context for the whole page: each one costs a thread of its own. */
let shared: AudioContext | null = null, noise: AudioBuffer | null = null;
/** The few building blocks from which the games make their sounds; with `?still` nothing sounds. */
export const sounds = () => {
  let last: BiquadFilterNode | null = null;
  /** What every sound of a game goes into, so that all of them can go dull at once. */
  const into = (c: AudioContext): AudioNode => { if (!last) { last = c.createBiquadFilter(); last.type = "lowpass"; last.frequency.value = CLEAR; last.connect(door(c)); } return last; };
  const dull = (hz: number, seconds: number): void => { if (last) last.frequency.setTargetAtTime(hz, last.context.currentTime, seconds / 3); };
  const ready = (): AudioContext | null => {
    if (silent()) return null;
    const ctx = (shared ??= new AudioContext());
    if (ctx.state === "suspended") void ctx.resume();
    if (!noise) { noise = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate); const d = noise.getChannelData(0); for (let k = 0; k < d.length; k += 1) d[k] = Math.random() * 2 - 1; }
    return ctx;
  };
  const out = (c: AudioContext, loud: number, lasts: number, { left, far, reach = 9 }: Way = { left: 0, far: 0 }, after = 0): GainNode => {
    const g = c.createGain(), pan = c.createStereoPanner(), t = c.currentTime + after, near = 1 / (1 + (far / reach) ** 2);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(Math.max(0.0002, loud * LOUD * near), t + 0.004);
    g.gain.exponentialRampToValueAtTime(0.0001, t + lasts);
    pan.pan.value = Math.max(-0.9, Math.min(0.9, -left));
    g.connect(pan).connect(into(c));
    return g;
  };
  const rush = (c: AudioContext, loud: number, lasts: number, from: number, to: number, way?: Way, after = 0, kind: BiquadFilterType = "lowpass"): void => {
    const s = c.createBufferSource(), f = c.createBiquadFilter(), t = c.currentTime + after;
    s.buffer = noise;
    f.type = kind;
    f.frequency.setValueAtTime(from, t);
    f.frequency.exponentialRampToValueAtTime(to, t + lasts);
    s.connect(f).connect(out(c, loud, lasts, way, after));
    s.start(t, Math.random() * 0.4, lasts + 0.05);
  };
  const tone = (c: AudioContext, loud: number, lasts: number, from: number, to: number, shape: OscillatorType, way?: Way, after = 0): void => {
    const o = c.createOscillator(), t = c.currentTime + after;
    o.type = shape;
    o.frequency.setValueAtTime(from, t);
    o.frequency.exponentialRampToValueAtTime(to, t + lasts);
    o.connect(out(c, loud, lasts, way, after));
    o.start(t);
    o.stop(t + lasts + 0.05);
  };
  /** A voice that calls out: a hard start, then it falls. */
  const voice = (c: AudioContext, loud: number, lasts: number, way: Way, from: number, top: number, to: number, after = 0): void => {
    const o = c.createOscillator(), g = out(c, loud, lasts, way, after), t = c.currentTime + after;
    o.type = "sawtooth";
    o.frequency.setValueAtTime(from, t);
    o.frequency.exponentialRampToValueAtTime(top, t + lasts * 0.2);
    o.frequency.exponentialRampToValueAtTime(to, t + lasts);
    for (const [hz, q, share] of [[850, 6, 1], [1250, 8, 0.6], [2700, 9, 0.25]]) { const f = c.createBiquadFilter(), part = c.createGain(); f.type = "bandpass"; f.frequency.value = hz; f.Q.value = q; part.gain.value = share; o.connect(f).connect(part).connect(g); }
    o.start(t);
    o.stop(t + lasts + 0.05);
  };
  const play = (job: (c: AudioContext) => void): void => { const c = ready(); if (c) job(c); };
  return { play, into, dull, out, rush, tone, voice, stop: (): void => { last?.disconnect(); last = null; } };
};
