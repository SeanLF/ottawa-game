import { sounds, type Way } from "../sounds.ts";

export const noise = () => {
  const { play, into, dull, rush, tone, voice, stop } = sounds();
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
    g.connect(pan).connect(into(c));
    o.start(t);
    wobble.start(t);
    o.stop(t + lasts);
    wobble.stop(t + lasts);
  };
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
    fall: () => { play((c) => { tone(c, 0.8, 1.6, 74, 30, "sine"); rush(c, 0.5, 0.22, 420, 90, undefined, 0.5); rush(c, 0.8, 0.3, 340, 60, undefined, 1.05); }); dull(340, 1.2); },
    stop,
  };
};
