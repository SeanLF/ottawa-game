import { workModel, works } from "./works";
import { me } from "../core/core";
import { sounds } from "../games/sounds";
import { recorded } from "../sound/recorded";

interface Place {
  x: number;
  y: number;
  model?: string;
}
const APART = 0.28,
  HEARS = 60;
/** Horns, bells and brakes in the street. Never two horns at the same moment, so that a queue does not sound like one long tone. */
export const horns = () => {
  const { say, wants } = recorded(sounds()),
    from = ({ x, y }: Place) => ({
      left: Math.sin(Math.atan2(y - me.y, x - me.x) - me.look),
      far: Math.hypot(x - me.x, y - me.y),
    });
  let last = -9;
  wants("horn", "horn long", "brakes", "bike bell", "crash");
  return {
    /** `luck` is of the car: each has a voice of its own, a little higher or lower. */
    horn: (at: Place, t: number, luck: number, long: boolean): boolean => {
      if (t - last < APART) return false;
      last = t;
      say(long ? "horn long" : "horn", from(at), {
        rate: (0.94 + luck * 0.12) * (at.model && workModel(at.model) ? works.models[at.model].horn : 1),
      });
      return true;
    },
    brakes: (at: Place, bike: boolean): void => say(bike ? "bike brakes" : "brakes", from(at)),
    /** One car rolls into another, not fast. */
    bump: (at: Place): void => {
      say("brakes", from(at));
      say("crash", from(at), { rate: 1.25, much: 0.45 });
    },
    /** A cyclist who wants to pass. */
    bell: (at: Place): void => {
      const way = from(at);
      if (way.far < HEARS) say("bike bell", way);
    },
  };
};
