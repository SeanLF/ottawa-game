import { me } from "../core";
import { sounds } from "../games/sounds";

const APART = 0.28, CARRIES = 26, BELL = 14;
/** Horns and brakes in the street. Never two at the same moment, so that a queue does not sound like one long tone. */
export const horns = () => {
  const { play, tone, rush } = sounds();
  let last = -9;
  const from = ({ x, y }: { x: number; y: number }, reach: number) => ({ left: Math.sin(Math.atan2(y - me.y, x - me.x) - me.look), far: Math.hypot(x - me.x, y - me.y), reach });
  return {
    horn: (at: { x: number; y: number }, t: number, luck: number, long: boolean): boolean => {
      if (t - last < APART) return false;
      last = t;
      const low = 340 + luck * 110, lasts = long ? 0.75 + luck * 0.5 : 0.22;
      play((c) => { for (const [hz, loud] of [[low, 0.16], [low * 1.26, 0.13]]) for (const after of long ? [0] : [0, 0.34]) tone(c, loud, lasts, hz, hz * 0.995, "sawtooth", from(at, CARRIES), after); });
      return true;
    },
    brakes: (at: { x: number; y: number }, bike: boolean): void => play((c) => { if (bike) tone(c, 0.05, 0.3, 2300, 1900, "sine", from(at, BELL)); else rush(c, 0.16, 0.6, 2600, 900, from(at, BELL), 0, "bandpass"); }),
  };
};
