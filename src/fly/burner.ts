import { sounds } from "../games/sounds.ts";

const LOUD = 0.34;
/** The roar of the fire over his head, for as long as it burns. `much` from 0 to 1. */
export const burner = () => {
  const { play, into, rush } = sounds();
  let air: { c: AudioContext; gain: GainNode } | null = null,
    was = 0;
  const begin = (): void =>
    play((c) => {
      const noise = c.createBuffer(1, c.sampleRate * 2, c.sampleRate),
        d = noise.getChannelData(0),
        source = c.createBufferSource(),
        low = c.createBiquadFilter(),
        high = c.createBiquadFilter(),
        hiss = c.createGain(),
        gain = c.createGain();
      for (let k = 0; k < d.length; k += 1) d[k] = Math.random() * 2 - 1;
      Object.assign(source, { buffer: noise, loop: true });
      low.type = "lowpass";
      low.frequency.value = 420;
      high.type = "bandpass";
      high.frequency.value = 1500;
      high.Q.value = 0.6;
      hiss.gain.value = 0.28;
      gain.gain.value = 0;
      source.connect(low).connect(gain);
      source.connect(high).connect(hiss).connect(gain);
      gain.connect(into(c));
      source.start();
      air = { c, gain };
    });
  const set = (much: number, slow: number): void => {
    if (air) air.gain.gain.setTargetAtTime(LOUD * much, air.c.currentTime, slow);
  };
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) {
      set(0, 0.05);
      was = 0;
    }
  });
  return (much: number): void => {
    if (much === was) return;
    if (!air) {
      if (!much) return;
      begin();
    }
    if (much && !was) play((c) => rush(c, 0.35, 0.3, 300, 1400));
    set(much, much ? 0.07 : 0.16);
    was = much;
  };
};
