import { recorded } from "../../../base/sound/sample-events.ts";
import { sounds, type Way } from "../../../base/sound/synth.ts";

const NEAR: Way = { left: 0, far: 0 };
export const noise = () => {
  const own = sounds(),
    { play, rush, tone, voice, stop } = own,
    real = recorded(own);
  real.wants("paint");
  return {
    pop: (way: Way = NEAR) =>
      play((c) => {
        rush(c, 0.55, 0.05, 2600, 700, way);
        tone(c, 0.5, 0.07, 330, 110, "sine", way);
        rush(c, 0.12, 0.16, 1400, 300, way, 0.03);
      }),
    splat: (way: Way) =>
      real.say("paint", way, {
        made: (c) => {
          rush(c, 0.5, 0.07, 1900, 380, way);
          tone(c, 0.35, 0.09, 420, 120, "sine", way);
          rush(c, 0.16, 0.12, 3200, 900, way, 0.05, "bandpass");
        },
      }),
    ouch: () =>
      play((c) => {
        rush(c, 0.8, 0.1, 1700, 260);
        tone(c, 0.7, 0.14, 300, 80, "sine");
      }),
    laugh: (way: Way, high: boolean) =>
      play((c) => {
        const f = high ? 330 : 190;
        for (let k = 0; k < 4; k += 1)
          voice(c, 0.42 - k * 0.06, 0.13, way, f * (1.12 - k * 0.05), f * (1.2 - k * 0.06), f * 0.8, k * 0.19);
      }),
    hey: (way: Way, high: boolean) =>
      play((c) => voice(c, 0.5, 0.34, way, high ? 290 : 165, high ? 400 : 235, high ? 240 : 140)),
    cheers: (way: Way) =>
      play((c) => {
        for (const [f, after] of [
          [300, 0],
          [350, 0.07],
          [190, 0.04],
        ])
          voice(c, 0.35, 0.7, way, f, f * 1.5, f * 1.15, after);
      }),
    empty: () =>
      play((c) => {
        tone(c, 0.12, 0.03, 1500, 1000, "square");
      }),
    load: () =>
      play((c) => {
        for (let k = 0; k < 9; k += 1)
          rush(c, 0.16, 0.03, 3600 - k * 120, 1800, undefined, 0.15 + k * 0.055, "bandpass");
        rush(c, 0.3, 0.05, 2400, 1200, undefined, 0.85, "bandpass");
      }),
    stop,
  };
};
