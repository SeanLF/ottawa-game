const LOUD = 0.5;
interface Way { left: number; far: number }
export const noise = () => {
  let ctx: AudioContext | null = null, hiss: AudioBuffer | null = null;
  const ready = (): AudioContext | null => {
    if (new URLSearchParams(location.search).has("still")) return null;
    ctx ??= new AudioContext();
    if (ctx.state === "suspended") void ctx.resume();
    if (!hiss) { hiss = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate); const d = hiss.getChannelData(0); for (let k = 0; k < d.length; k += 1) d[k] = Math.random() * 2 - 1; }
    return ctx;
  };
  const out = (c: AudioContext, loud: number, lasts: number, { left, far }: Way = { left: 0, far: 0 }, after = 0): GainNode => {
    const g = c.createGain(), pan = c.createStereoPanner(), t = c.currentTime + after, near = 1 / (1 + (far / 9) ** 2);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(Math.max(0.0002, loud * LOUD * near), t + 0.004);
    g.gain.exponentialRampToValueAtTime(0.0001, t + lasts);
    pan.pan.value = Math.max(-0.9, Math.min(0.9, -left));
    g.connect(pan).connect(c.destination);
    return g;
  };
  const rush = (c: AudioContext, loud: number, lasts: number, from: number, to: number, way?: Way, after = 0, kind: BiquadFilterType = "lowpass"): void => {
    const s = c.createBufferSource(), f = c.createBiquadFilter(), t = c.currentTime + after;
    s.buffer = hiss;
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
  const groan = (c: AudioContext, loud: number, way: Way, deep: number): void => {
    const o = c.createOscillator(), wobble = c.createOscillator(), depth = c.createGain(), a = c.createBiquadFilter(), b = c.createBiquadFilter(), g = c.createGain(), t = c.currentTime, lasts = 1.1 + Math.random() * 0.8, base = deep * (0.9 + Math.random() * 0.25);
    o.type = "sawtooth";
    o.frequency.setValueAtTime(base * 1.15, t);
    o.frequency.linearRampToValueAtTime(base * 0.8, t + lasts);
    wobble.frequency.value = 7 + Math.random() * 5;
    depth.gain.value = base * 0.09;
    wobble.connect(depth).connect(o.frequency);
    for (const [f, hz, q] of [[a, 480, 5], [b, 980, 7]] as const) { f.type = "bandpass"; f.Q.value = q; f.frequency.setValueAtTime(hz * 0.8, t); f.frequency.linearRampToValueAtTime(hz * 1.15, t + lasts * 0.4); f.frequency.linearRampToValueAtTime(hz * 0.7, t + lasts); o.connect(f).connect(g); }
    const near = 1 / (1 + (way.far / 7) ** 2), pan = c.createStereoPanner();
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(loud * near, t + lasts * 0.3);
    g.gain.linearRampToValueAtTime(0, t + lasts);
    pan.pan.value = Math.max(-0.9, Math.min(0.9, -way.left));
    g.connect(pan).connect(c.destination);
    o.start(t);
    wobble.start(t);
    o.stop(t + lasts);
    wobble.stop(t + lasts);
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
  return {
    shot: () => play((c) => { rush(c, 1, 0.09, 9000, 1800); rush(c, 0.7, 0.32, 2600, 260); tone(c, 0.9, 0.16, 170, 48, "sine"); rush(c, 0.14, 0.9, 900, 180, undefined, 0.05); }),
    empty: () => play((c) => { tone(c, 0.12, 0.03, 2100, 1500, "square"); }),
    load: () => play((c) => { rush(c, 0.25, 0.05, 3000, 1600, undefined, 0.15, "bandpass"); rush(c, 0.3, 0.06, 2200, 1200, undefined, 0.75, "bandpass"); rush(c, 0.35, 0.05, 4200, 2200, undefined, 1.1, "bandpass"); }),
    thud: (way: Way) => play((c) => { tone(c, 0.5, 0.14, 130, 60, "sine", way); rush(c, 0.22, 0.09, 900, 300, way); }),
    groan: (way: Way) => play((c) => groan(c, 0.32, way, 82)),
    bark: (way: Way) => play((c) => { for (const after of [0, 0.24 + Math.random() * 0.1]) { tone(c, 0.3, 0.13, 210 + Math.random() * 40, 92, "sawtooth", way, after); rush(c, 0.3, 0.14, 1500, 420, way, after, "bandpass"); } }),
    bitten: () => play((c) => { tone(c, 0.7, 0.3, 95, 42, "sine"); rush(c, 0.35, 0.18, 700, 200); }),
    cry: (way: Way, high: boolean) => play((c) => voice(c, 0.9, 0.55, way, high ? 300 : 170, high ? 420 : 250, high ? 210 : 120)),
    scream: (way: Way, after: number) => play((c) => voice(c, 0.6, 0.7 + Math.random() * 0.3, way, 480, 760 + Math.random() * 160, 420, after)),
    stop: () => { void ctx?.close(); ctx = null; },
  };
};
