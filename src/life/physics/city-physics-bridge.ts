import { outdoorStep, type Step } from "../../base/core/frame-phases.ts";
import { me, uni } from "../../base/core/runtime-globals.ts";
import { type Swims, swims } from "../../place/nature/water/swimming.ts";
import { learns, takesOf, his as takesOfHis } from "../getting-up/getup-clips.ts";
import type { Folk } from "../people/crowd.ts";
import type { Person } from "../people/person.ts";
import { heft } from "../traffic/vehicle-weight.ts";
import { type Fallen, fallen, scene, type Thrown } from "./fallen-bodies.ts";
import { type Lands, type Physics, physics, type Rolling, type Site } from "./index.ts";
import type { Thrown as Thing } from "./loose-objects.ts";
import numbers from "./numbers.json" with { type: "json" };
import { himself } from "./player-ragdoll.ts";
import type { Kick, Skid } from "./skid-marks.ts";
import { BED } from "./vehicle-bodies.ts";

interface Wheeled {
  x: number;
  y: number;
  z: number;
  dx: number;
  dy: number;
  front: number;
  rear: number;
  wide: number;
  v?: number;
  model?: string;
  fleet?: string;
  team?: unknown;
  bare?: boolean;
}
export interface City extends Pick<Site, "height" | "walls" | "posts" | "splashes"> {
  wet: (x: number, y: number) => number | null;
  wheeled: () => Iterable<readonly Wheeled[]>;
  free: (x: number, y: number) => boolean;
  his: () => Rolling | null;
}
const ROWS = 40,
  BUS = "bus",
  PERSON = 75,
  HANDS = 0.85,
  LIFTS = 0.06,
  STEP = 0.6,
  OVER = 0.6,
  TALL = 1.75;
const isWheeled = (r: Pick<Wheeled, "fleet" | "team">): boolean => r.fleet !== "bikes" && !r.team,
  heavyOf = (r: Pick<Wheeled, "fleet" | "model">): number =>
    heft({ fleet: r.fleet ?? "", model: r.model ?? r.fleet ?? BUS });
export const blowOf = (heavy: number, vx: number, vy: number): Thrown["blow"] => {
  const share = heavy / (heavy + PERSON);
  return { way: scene(vx * share, vy * share, Math.hypot(vx, vy) * LIFTS), high: HANDS };
};
export const isLight = (heavy: number): boolean => heavy < numbers.rides.light;
export const isShaped = (r: Pick<Wheeled, "fleet" | "team" | "model">): boolean => isWheeled(r) && !isLight(heavyOf(r));
export const tumbling = (() => {
  let world: Physics | null = null,
    people: Fallen<Person> | null = null,
    folk: Folk | null = null;
  const speedOf = (p: Person): Thrown["speed"] => {
    const g = folk?.parts.get(p)?.gait;
    return scene(g?.vx ?? 0, g?.vy ?? 0);
  };
  const his = himself(() => world, takesOfHis),
    sliding = new Set<object>();
  let ground: Pick<City, "height" | "free" | "wet"> | null = null,
    swim: Swims<Person> | null = null;
  return {
    begins: ({ height, walls, posts, wheeled, free, his: own, wet, splashes }: City): void => {
      ground = { height, free, wet };
      swim = swims<Person>({
        level: (x, y, z) => {
          const at = wet(x, y);
          return at !== null && z < at + OVER ? at : null;
        },
        dry: free,
        bank: height,
        tall: () => TALL,
        now: () => uni.uT.value,
      });
      world = physics({
        height,
        walls,
        posts,
        wet,
        splashes,
        rides: function* (near): Iterable<Rolling> {
          const mine = own();
          if (mine) yield mine;
          for (const list of wheeled())
            for (const r of list)
              if (!sliding.has(r) && isWheeled(r) && near(r)) {
                const model = r.model ?? r.fleet ?? BUS,
                  v = r.v ?? 0;
                yield {
                  of: r,
                  model: r.bare ? BED : model,
                  x: r.x,
                  y: r.y,
                  z: r.z,
                  front: r.front,
                  rear: r.rear,
                  wide: r.wide,
                  face: Math.atan2(r.dy, r.dx),
                  vx: r.dx * v,
                  vy: r.dy * v,
                  heavy: heavyOf(r),
                };
              }
        },
      });
    },
    warm: (): void => {
      world?.warm();
      void learns();
    },
    joins: (crowd: Folk): void => {
      if (folk === crowd || !world?.ready()) return;
      people?.clear();
      folk = crowd;
      people = null;
      crowd
        .lend(ROWS)
        .then((lent) => {
          if (folk !== crowd || !world) return;
          const now = fallen<Person>(
            world,
            lent,
            {
              takes: takesOf,
              old: (p) => crowd.parts.get(p)?.does.as === "old",
              level: (x, y, z) => {
                const to = ground?.height(x, y) ?? z;
                return Math.abs(to - z) < STEP ? to : z;
              },
              free: (x, y) => ground?.free(x, y) ?? true,
              treads: (p) => {
                const deep = swim?.treads(p) ?? null;
                if (deep !== null) swim?.soaks(p);
                return deep;
              },
            },
            () => uni.uT.value,
          );
          people = now;
          crowd.lays((p, order) => {
            const told = now.order(p, order);
            return now.has(p) || !swim ? told : swim.order(p, told);
          });
        })
        .catch((e: unknown) => {
          console.warn("nobody can be thrown", String(e));
        });
    },
    met: (p: Person, blow?: Thrown["blow"]): boolean => people?.begin(p, { speed: speedOf(p), blow }) ?? false,
    burst: (p: Person, from: { x: number; y: number; z: number }, push: number): boolean =>
      people?.begin(p, { speed: speedOf(p), burst: { from: scene(from.x, from.y, from.z), push } }) ?? false,
    falls: (p: Person): boolean => people !== null && people.has(p) && people.rested(p) === null,
    soaks: (p: Person): void => {
      swim?.soaks(p);
    },
    wakes: (p: Person): number | null => people?.wakes(p) ?? null,
    his,
    throws: (thing: Thing, then: Lands): number | null => world?.throws(thing, then) ?? null,
    leaves: (slot: number): void => {
      world?.leaves(slot);
    },
    skids: (car: object, how: Skid, then: Lands): number | null => {
      const slot =
        world?.skids(how, (lies, out, at) => {
          if (lies) sliding.delete(car);
          then(lies, out, at);
        }) ?? null;
      if (slot !== null) sliding.add(car);
      return slot;
    },
    kicks: (slot: number, by: Kick): void => {
      world?.kicks(slot, by);
    },
    step: (dt: number): void => {
      if (folk && people) people.step(folk.people);
      world?.step(dt);
    },
    now: () => ({
      ...(world?.now() ?? { falls: 0, things: 0, ms: 0 }),
      ready: world?.ready() ?? false,
      crowd: people !== null,
      at: { x: me.x, y: me.y },
    }),
  };
})();
export const falls = ({
  crowd,
  crashed,
  loads,
  ripples,
}: {
  crowd: { readonly now: Folk | null };
  crashed: { step: () => void };
  loads: { step: (dt: number) => void };
  ripples: { step: (at: typeof me) => void };
}): Step[] => [
  outdoorStep("falls", ({ calm }) => {
    if (crowd.now) tumbling.joins(crowd.now);
    crashed.step();
    tumbling.step(calm);
    loads.step(calm);
    ripples.step(me);
  }),
];
