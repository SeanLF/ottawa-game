import { z } from "zod";
import raw from "./guard.json" with { type: "json" };
import {
  alone,
  type Goes,
  type March,
  type Marcher,
  marchOf,
  type Now,
  pieces,
  type Piece,
  type Place,
  restOf,
  type Spot,
  stand,
  table,
} from "./ranks.ts";

/** The parades of the summer, each made of units that march to one music. */
const metres = z.number().positive(),
  spot = z.tuple([z.number(), z.number()]),
  beats = z.int().nonnegative(),
  date = z.tuple([z.int().min(1).max(12), z.int().min(1).max(31)]),
  who = z.enum(["band", "old", "new"]);
export const drill = z
  .strictObject({
    why: z.string(),
    at: spot,
    turn: z.number(),
    from: date,
    to: date,
    hours: z.array(z.number()),
    lasts: metres,
    sees: metres,
    near: metres,
    falls: metres,
    step: metres,
    stands: beats,
    tunes: z.array(z.string()).min(1),
    rest: beats.multipleOf(2),
    units: z.array(
      z.strictObject({
        who,
        round: metres,
        files: metres,
        ranks: metres,
        way: z.array(spot).min(2),
        halts: spot,
        turned: z.number(),
        until: beats.multipleOf(2),
      }),
    ),
    bodies: z.array(z.tuple([z.string(), z.string()])).min(1),
    sizes: z.array(metres).min(1),
    deep: z.int().positive(),
    wide: z.int().positive(),
    steps: z.array(
      z.strictObject({
        who,
        rank: z.number(),
        file: z.number(),
        goes: z.array(z.strictObject({ beat: beats, to: spot.optional(), looks: z.number().optional() })),
      }),
    ),
  })
  .parse(raw);
export type One = Marcher & { /** The model of his uniform. */ suit: string; goes?: readonly Goes[] };
export interface Unit {
  march: March;
  people: readonly One[];
}
export interface Show {
  units: Unit[];
  list: readonly Piece[];
  over: number /** Within so many metres nobody comes or goes while he looks. */;
  sees: number /** Whoever has just come finds the first of them so many metres off, on their way. */;
  near: number /** Somebody stops and claps when the music is over. */;
  claps: boolean;
}
const RAD = Math.PI / 180,
  turned = drill.turn * RAD,
  c = Math.cos(turned),
  s = Math.sin(turned);
/** From the frame of the lawn to the map. */
export const onMap = ([u, v]: Spot): Spot => [drill.at[0] + c * u - s * v, drill.at[1] + s * u + c * v];
const pipers: readonly One[] = table.people.map((p) => ({ ...p, suit: "band-1" }));
const band = (way: string): Show => {
  const march = marchOf({ ...table, points: table.ways[way], list: pieces });
  return {
    units: [{ march, people: pipers }],
    list: pieces,
    over: march.over,
    sees: table.sees,
    near: 55,
    claps: true,
  };
};
/** How far along a way a place lies that is on it. */
const upTo = (march: March, [x, y]: Spot): number => {
  let best = 0,
    near = Infinity;
  for (let d = 0; d < march.way.long; d += 0.1) {
    const p = stand(march, { along: d - march.depth }, { rank: 0, file: 0 }),
      far = Math.hypot(p.x - x, p.y - y);
    if (far < near) {
      near = far;
      best = d;
    }
  }
  return best;
};
const guard = (): Show => {
  const rest = restOf(drill.rest, pieces[0]),
    list = drill.tunes.map((id) => (id === "rest" ? rest : (pieces.find((p) => p.clip === id) ?? rest)));
  const ranks: One[] = Array.from({ length: drill.deep * drill.wide }, (_, k) => {
    const [body, suit] = drill.bodies[(k * 3 + Math.floor(k / 4)) % drill.bodies.length];
    return {
      rank: Math.floor(k / drill.wide),
      file: (drill.wide - 1) / 2 - (k % drill.wide),
      does: "guard" as const,
      body,
      suit,
      size: drill.sizes[(k * 5 + 1) % drill.sizes.length],
    };
  });
  const units = drill.units.map(({ who: name, way, halts, until, turned: quarter, ...rows }): Unit => {
    const people =
      name === "band"
        ? pipers
        : ranks.map((p): One => {
            const goes = drill.steps.find((q) => q.who === name && q.rank === p.rank && q.file === p.file)?.goes;
            return goes
              ? {
                  ...p,
                  goes: goes.map((g) => ({
                    beat: g.beat,
                    ...(g.to && { to: onMap(g.to) }),
                    ...(g.looks !== undefined && { looks: g.looks * RAD + turned }),
                  })),
                }
              : p;
          });
    const plan = {
      ...rows,
      points: way.map(onMap),
      people,
      step: drill.step,
      stands: drill.stands,
      falls: drill.falls,
      list,
      once: true,
    };
    return {
      people,
      march: marchOf({ ...plan, stops: [{ at: upTo(marchOf(plan), onMap(halts)), until, turned: quarter * RAD }] }),
    };
  });
  return {
    units,
    list,
    over: Math.max(...units.map((u) => u.march.over)),
    sees: drill.sees,
    near: drill.near,
    claps: false,
  };
};
const made = new Map<string, Show>();
export const GUARD = "guard",
  showOf = (name: string): Show => {
    const had = made.get(name) ?? (name === GUARD ? guard() : band(name));
    made.set(name, had);
    return had;
  };
/** Where everybody of a unit is: `now` must be the unit's own. */
export const placeOf = ({ march }: Unit, now: Now, one: One, out?: Place): Place => {
  const place = stand(march, now, one, out);
  return one.goes ? alone(place, one.goes, now.beats, march.plan.step) : place;
};
