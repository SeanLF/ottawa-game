import { me, uni } from "../core/core";
import type { Folk, Person } from "../people/folk";
import { heft } from "../traffic/weight.ts";
import { his as takesOfHis, learns, takesOf } from "../getup/takes.ts";
import { fallen, type Fallen, scene, type Thrown } from "./fallen.ts";
import { himself } from "./himself.ts";
import { BED } from "./rides.ts";
import type { Kick, Skid } from "./skids.ts";
import type { Thrown as Thing } from "./things.ts";
import { type Swims, swims } from "../water/swims.ts";
import { type Lands, type Physics, physics, type Rolling, type Site } from "./index.ts";
import numbers from "./numbers.json" with { type: "json" };

/** Anything on wheels as the streets, the rails and the parking places know it. */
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
  team?: unknown /** A truck without its load. */;
  bare?: boolean;
}
export interface City extends Pick<Site, "height" | "walls" | "posts" | "splashes"> {
  /** The height of the water where somebody can fall in, or null. */ wet: (x: number, y: number) => number | null;
  wheeled: () => Iterable<readonly Wheeled[]> /** Somebody can stand there. */;
  free: (x: number, y: number) => boolean /** What he drives, when it is made of steel. */;
  his: () => Rolling | null;
}
const ROWS = 40,
  BUS = "bus",
  PERSON = 75,
  HANDS = 0.85,
  LIFTS = 0.06,
  /** Higher than this it is another floor, not the ground he lies on. */ STEP = 0.6,
  /** Whoever is higher over the water than this stands on a bridge. */ OVER = 0.6,
  TALL = 1.75;
const isWheeled = (r: Pick<Wheeled, "fleet" | "team">): boolean => r.fleet !== "bikes" && !r.team,
  heavyOf = (r: Pick<Wheeled, "fleet" | "model">): number =>
    heft({ fleet: r.fleet ?? "", model: r.model ?? r.fleet ?? BUS });
/** Something light that meets a person: it gives him the share of its speed that its weight allows, and it meets him at the height of its handlebar. */
export const blowOf = (heavy: number, vx: number, vy: number): Thrown["blow"] => {
  const share = heavy / (heavy + PERSON);
  return { way: scene(vx * share, vy * share, Math.hypot(vx, vy) * LIFTS), high: HANDS };
};
/** Too light to be a body of its own in the physics. */
export const isLight = (heavy: number): boolean => heavy < numbers.rides.light;
/** It has a body of its own in the physics and needs no blow. */
export const isShaped = (r: Pick<Wheeled, "fleet" | "team" | "model">): boolean => isWheeled(r) && !isLight(heavyOf(r));
/** The one physics of the page. Without it, before it is loaded or when too many fall, everybody falls as recorded. */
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
    /** The crowd that is in the street now. */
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
    /** A ride meets him. Something heavy pushes him by itself; `blow` is for what is too light for that. */
    met: (p: Person, blow?: Thrown["blow"]): boolean => people?.begin(p, { speed: speedOf(p), blow }) ?? false,
    /** Something bursts there and makes him so fast. */
    burst: (p: Person, from: { x: number; y: number; z: number }, push: number): boolean =>
      people?.begin(p, { speed: speedOf(p), burst: { from: scene(from.x, from.y, from.z), push } }) ?? false,
    /** He has not come to rest yet. */
    falls: (p: Person): boolean => people !== null && people.has(p) && people.rested(p) === null,
    /** He is in the water without having fallen, and swims out. */
    soaks: (p: Person): void => {
      swim?.soaks(p);
    },
    /** Seconds that he needs to get up, once he has begun. */
    wakes: (p: Person): number | null => people?.wakes(p) ?? null,
    his,
    /** Something in the street is knocked over or thrown. Null when there is no room or no engine: then it falls as before. */
    throws: (thing: Thing, then: Lands): number | null => world?.throws(thing, then) ?? null,
    leaves: (slot: number): void => {
      world?.leaves(slot);
    },
    /** This car slides from now on, until it stands. Null when there is no room or no engine. */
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
