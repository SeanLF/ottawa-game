import { sounds } from "../games/sounds.ts";

const LOUD = 0.3;
/** The wind in his ears: a hiss that never stops, higher and louder the faster he is. `much` from 0 to 1. */
export const wind = () => {
  const { play, into, rush, tone } = sounds();
  let air: { c: AudioContext; high: BiquadFilterNode; low: BiquadFilterNode; gain: GainNode } | null = null,
    was = 0;
  const begin = (): void =>
    play((c) => {
      const noise = c.createBuffer(1, c.sampleRate * 3, c.sampleRate),
        d = noise.getChannelData(0),
        source = c.createBufferSource(),
        high = c.createBiquadFilter(),
        low = c.createBiquadFilter(),
        part = c.createGain(),
        gain = c.createGain();
      for (let k = 0; k < d.length; k += 1) d[k] = Math.random() * 2 - 1;
      source.buffer = noise;
      source.loop = true;
      high.type = "bandpass";
      high.Q.value = 0.8;
      low.type = "lowpass";
      low.frequency.value = 160;
      part.gain.value = 0.9;
      gain.gain.value = 0;
      source.connect(high).connect(gain);
      source.connect(low).connect(part).connect(gain);
      gain.connect(into(c));
      source.start();
      air = { c, high, low, gain };
    });
  const quiet = (): void => {
    if (air) air.gain.gain.setTargetAtTime(0, air.c.currentTime, 0.08);
    was = 0;
  };
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) quiet();
  });
  return {
    step: (much: number, clock: number): void => {
      if (much < 0.02) {
        if (was) quiet();
        return;
      }
      if (!air) begin();
      was = much;
      if (!air) return;
      const { c, high, low, gain } = air,
        t = c.currentTime,
        gusts = 1 + 0.16 * Math.sin(clock * 1.9) + 0.1 * Math.sin(clock * 4.3 + 1);
      high.frequency.setTargetAtTime((320 + 1500 * much) * gusts, t, 0.1);
      low.frequency.setTargetAtTime(90 + 170 * much, t, 0.1);
      gain.gain.setTargetAtTime(LOUD * much ** 1.5 * gusts, t, 0.12);
    },
    off: (): void =>
      play((c) => {
        rush(c, 0.55, 0.7, 260, 1500, undefined, 0, "bandpass");
        tone(c, 0.5, 0.28, 95, 38, "sine");
      }),
    lands: (hard: number): void =>
      play((c) => {
        tone(c, 0.9 * hard, 0.32, 82, 31, "sine");
        rush(c, 0.5 * hard, 0.22, 900, 140);
        rush(c, 0.16 * hard, 0.6, 2400, 700, undefined, 0.05, "bandpass");
      }),
    full: (): void =>
      play((c) => {
        tone(c, 0.8, 0.7, 64, 27, "sine");
        rush(c, 0.6, 0.9, 1600, 160);
      }),
  };
};
