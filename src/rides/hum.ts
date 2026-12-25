import { sounds } from "../games/sounds.ts";

/** How the engine of a make sounds: turns a second when it idles and at the red line, where its gears end in m/s, and how rough it is. */
export interface Voice { idle: number; red: number; gears: readonly number[]; rough: number; loud: number }
export const VOICES = {
  motor: { idle: 26, red: 118, gears: [8, 15, 23, 32, 48], rough: 0.5, loud: 0.11 },
  heavy: { idle: 15, red: 52, gears: [4, 8, 13, 19, 34], rough: 0.9, loud: 0.15 },
  bike: { idle: 30, red: 165, gears: [13, 21, 30, 39, 52], rough: 0.7, loud: 0.12 },
} as const satisfies Record<string, Voice>;
/** Its pitch at a speed: it climbs through each gear and falls back at the next one. With the gas shut it hangs lower. */
export const pitched = ({ idle, red, gears }: Voice, speed: number, gas: number): number => {
  const v = Math.abs(speed), k = Math.max(0, gears.findIndex((g) => v < g)), top = gears[k], low = k ? gears[k - 1] * 0.55 : 0, share = Math.min(1, Math.max(0, (v - low) / (top - low)));
  return Math.max(idle, idle + (red - idle) * share * (0.78 + 0.22 * gas));
};
/** One engine that runs while he drives, and the tyres when they slide. */
export const hum = () => {
  const { play, into, rush, tone, stop } = sounds();
  let parts: { c: AudioContext; low: OscillatorNode; high: OscillatorNode; soft: BiquadFilterNode; gain: GainNode } | null = null, at = 0, cries = 0;
  const begin = (): void => play((c) => {
    const low = c.createOscillator(), high = c.createOscillator(), soft = c.createBiquadFilter(), gain = c.createGain(), half = c.createGain();
    low.type = "sawtooth"; high.type = "square"; soft.type = "lowpass"; gain.gain.value = 0; half.gain.value = 0.35;
    low.connect(soft); high.connect(half).connect(soft); soft.connect(gain).connect(into(c));
    low.start(); high.start();
    parts = { c, low, high, soft, gain };
  });
  /** The clock of the page stops when he looks at another tab, the sound would not. */
  document.addEventListener("visibilitychange", () => { if (document.hidden && parts) parts.gain.gain.setTargetAtTime(0, parts.c.currentTime, 0.05); });
  return {
    step: (dt: number, voice: Voice | null, speed: number, gas: number, slide: number): void => {
      if (!voice) { if (parts) parts.gain.gain.setTargetAtTime(0, parts.c.currentTime, 0.12); at = 0; return; }
      if (!parts) begin();
      const to = pitched(voice, speed, gas);
      at = at ? at + (to - at) * (1 - Math.exp(-9 * dt)) : to;
      if (parts) {
        const { c, low, high, soft, gain } = parts, t = c.currentTime;
        low.frequency.setTargetAtTime(at, t, 0.03);
        high.frequency.setTargetAtTime(at / 2 * (1 + (Math.random() - 0.5) * 0.05 * voice.rough), t, 0.03);
        soft.frequency.setTargetAtTime(180 + at * (3 + 9 * gas), t, 0.05);
        gain.gain.setTargetAtTime(voice.loud * (0.35 + 0.65 * gas), t, 0.06);
      }
      cries -= dt;
      if (slide > 0.28 && cries <= 0) { cries = 0.09; play((c) => { const hz = 820 + 240 * slide + Math.random() * 90; tone(c, 0.12 * slide, 0.17, hz, hz * 0.94, "triangle"); rush(c, 0.32 * slide, 0.18, 1900, 1500, undefined, 0, "bandpass"); }); }
    },
    stop,
  };
};
