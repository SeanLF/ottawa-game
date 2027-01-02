import { atPoint, cityOf, SOLAR, TODAY } from "../city-styles/city.ts";
import { input } from "../core/controls.ts";
import { me, uni } from "../core/core.ts";
import { past } from "../core/past.ts";
import { outdoorStep, peopleStep, type Step } from "../core/steps.ts";
import { flow, world } from "../core/world.ts";
import { air as airs, type Ground } from "./air.ts";
import { lies } from "./mix.ts";
import { murmur } from "./murmur.ts";
import { music } from "./music.ts";
import { type Now, own } from "./own.ts";
import { stagehand } from "./stage.ts";
import { type Him, type Rolls, street as rumbles } from "./street.ts";

const CYCLES = new Set<string>(["bike", "ebike", "cargo"]);

export const hearing = ({
  ground,
  walker,
  leaves,
  day,
  sky,
  crowds,
  heard,
  wheels,
  buses,
  paved,
  ramps,
}: {
  ground: Ground;
  walker: {
    indoors: () => unknown;
    speed: () => number;
    onIce: () => boolean;
    pose: () => { stop: number };
  };
  leaves: () => number;
  day: () => number;
  sky: () => { snow: number; snowing: number; rain: number; bare: number };
  crowds: () => Parameters<ReturnType<typeof murmur>>[1];
  heard: (x: number, y: number) => number;
  wheels: () => readonly Rolls[];
  buses: () => readonly Rolls[];
  paved: Him["paved"];
  ramps: () => Now["ramps"];
}): { talking: Step[]; his: Step[] } => {
  const talk = murmur(),
    band = music(),
    stage = stagehand(),
    din = rumbles(),
    hisOwn = own(),
    breath = airs(ground);
  return {
    talking: [
      peopleStep("music", ({ out }) => {
        const { style, hour, month } = world.get();
        stage({
          x: me.x,
          y: me.y,
          look: me.look,
          month: Math.round(month),
          day: day(),
          hour,
          style: past() || !cityOf(style).events ? null : me.dream > 0.5 ? SOLAR : TODAY,
          out: out && !walker.indoors(),
        });
        band({ style, leaves: leaves() });
      }),
      outdoorStep("talk", ({ calm }) => talk(calm, crowds(), heard(me.x, me.y))),
    ],
    his: [
      peopleStep("own", () => {
        const { ride } = world.get();
        hisOwn({
          ride,
          speed: walker.speed(),
          ice: walker.onIce(),
          stop: walker.pose().stop,
          x: me.x,
          y: me.y,
          look: me.look,
          ramps: ramps(),
          level: me.indoors ?? 0,
        });
      }),
      outdoorStep("din", ({ calm }) => {
        const { ride } = world.get(),
          speed = walker.speed();
        din(calm, [wheels(), buses()], {
          x: me.x,
          y: me.y,
          look: me.look,
          past: past(),
          dream: me.dream > 0.5,
          snow: uni.uSeason.value.x,
          bike: CYCLES.has(ride) ? { speed, pedals: input.stick("walk")[1] > 0.1 } : null,
          cart:
            ride === "carriage" ? { x: me.x, y: me.y, v: speed, dx: Math.cos(me.look), dy: Math.sin(me.look) } : null,
          paved,
        });
      }),
      outdoorStep("air", ({ calm }) => {
        lies.snow = uni.uSeason.value.x;
        const { hour, month, style } = world.get(),
          { snow, snowing, rain, bare } = sky();
        breath(calm, {
          x: me.x,
          y: me.y,
          look: me.look,
          lift: me.lift,
          hour,
          month: Math.round(month),
          snow,
          snowing,
          rain,
          bare,
          people: flow("people"),
          city: me.dream > 0.5 ? SOLAR : atPoint(style, past()),
        });
      }),
    ],
  };
};
