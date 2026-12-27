import type * as Rapier from "@dimforge/rapier3d-compat";
import { type Engine, LOG, SPOT, THING } from "./groups.ts";
import numbers from "./numbers.json" with { type: "json" };
import { buoys, type Dips, dipsOf, type Level } from "./water.ts";

type Three = readonly [number, number, number];
/** One stiff piece of a thing as it stands: its middle from the middle of the thing, half its size, its turn as four numbers, and its share of the weight. */
export type Box = readonly [
  x: number,
  y: number,
  z: number,
  wide: number,
  high: number,
  deep: number,
  a: number,
  b: number,
  c: number,
  w: number,
  share: number,
];
/** Something that is knocked over or thrown, in scene metres. `at` is its middle, `hit` the spot that the blow meets, and `speed` how fast the blow makes that spot. */
export interface Thrown {
  at: Three;
  boxes: readonly Box[];
  kilos: number;
  speed: Three;
  hit: Three /** Its weight as a share of the water it pushes away: what is over one sinks. */;
  dense?: number /** Its boxes are round along their longest side, as a log is: it rolls, and for longer than what has edges. */;
  round?: boolean /** It leaves a ride that it lies on or in, and is not pushed out of that. */;
  rode?: boolean /** The pile it belongs to: on dry land all of it comes to rest at once, or what lies on top would fall through what lies already. */;
  pile?: number;
}
/** What fills with water, and from which end. */
export interface Fills {
  over: number;
  nose: number;
}
const own = numbers.things,
  sea = numbers.water;
interface Body {
  body: Rapier.RigidBody;
  age: number;
  calm: number;
  lies: boolean /** The last ground that is known under it, and how near its middle can come to that. */;
  ground: number;
  least: number /** The corners of its boxes, from its middle, and how far the furthest is. */;
  rim: Float32Array;
  reach: number /** How far its skin is from those corners: nothing for a box, and for a log, whose corners are the ends of its middle line, half its thickness. */;
  thick: number /** Seconds after which it lies in any case. */;
  most: number;
  dips: Dips;
  pile?: number /** It is quiet, and waits for the rest of its pile. */;
  rests: boolean /** How much of it is under water, and since when. */;
  wet: number;
  soaked: number;
  fills?: Fills;
}
type Point = { at: { x: number; y: number; z: number } };
/** The corners of its boxes that a ride can meet, and the lowest of all. */
const feet = ({ at, boxes }: Thrown): { low: number; points: Point[]; rim: Float32Array } => {
  const all = boxes.flatMap(([x, y, z, wide, high, deep, a, b, c, w]) =>
      [-1, 1].flatMap((i) =>
        [-1, 1].flatMap((j) =>
          [-1, 1].map((k): Point => {
            const p = i * wide,
              q = j * high,
              r = k * deep,
              e = 2 * (b * r - c * q),
              f = 2 * (c * p - a * r),
              g = 2 * (a * q - b * p);
            return {
              at: {
                x: at[0] + x + p + w * e + b * g - c * f,
                y: at[1] + y + q + w * f + c * e - a * g,
                z: at[2] + z + r + w * g + a * f - b * e,
              },
            };
          }),
        ),
      ),
    ),
    low = Math.min(...all.map((p) => p.at.y));
  return {
    low,
    points: all.filter((p) => p.at.y < low + own.meets),
    rim: Float32Array.from(all.flatMap((p) => [p.at.x - at[0], p.at.y - at[1], p.at.z - at[2]])),
  };
};
/** A log as a capsule: the long way of its box, how far its round ends are from the middle, and its radius. */
const capsuleOf = ([, , , ...sides]: Box): { long: number; half: number; r: number } => {
  const long = sides.slice(0, 3).indexOf(Math.max(sides[0], sides[1], sides[2])),
    r = Math.max(own.least, Math.min(sides[0], sides[1], sides[2]));
  return { long, half: Math.max(own.least, sides[long] - r), r };
};
/** From the upright that the engine gives a capsule to the long way of its box, one after the other of the four numbers. */
const LONG = [
  [0, 0, -Math.SQRT1_2, Math.SQRT1_2],
  [0, 0, 0, 1],
  [Math.SQRT1_2, 0, 0, Math.SQRT1_2],
] as const;
const after = (a: readonly number[], b: readonly number[]): { x: number; y: number; z: number; w: number } => ({
  x: a[3] * b[0] + a[0] * b[3] + a[1] * b[2] - a[2] * b[1],
  y: a[3] * b[1] - a[0] * b[2] + a[1] * b[3] + a[2] * b[0],
  z: a[3] * b[2] + a[0] * b[1] - a[1] * b[0] + a[2] * b[3],
  w: a[3] * b[3] - a[0] * b[0] - a[1] * b[1] - a[2] * b[2],
});
/** Both ends and the middle of each middle line, from the middle of the thing. */
const lineOf = (boxes: readonly Box[]): Float32Array =>
  Float32Array.from(
    boxes.flatMap((b) => {
      const [x, y, z, , , , p, q, s, w] = b,
        { long, half } = capsuleOf(b),
        v = [0, 0, 0];
      v[long] = half;
      const e = 2 * (q * v[2] - s * v[1]),
        f = 2 * (s * v[0] - p * v[2]),
        g = 2 * (p * v[1] - q * v[0]),
        way = [v[0] + w * e + q * g - s * f, v[1] + w * f + s * e - p * g, v[2] + w * g + p * f - q * e];
      return [-1, 0, 1].flatMap((n) => [x + way[0] * n, y + way[1] * n, z + way[2] * n]);
    }),
  );
const reachOf = (rim: Float32Array): number => {
  let far = 0;
  for (let k = 0; k < rim.length; k += 3) far = Math.max(far, Math.hypot(rim[k], rim[k + 1], rim[k + 2]));
  return far;
};
/** The square of ground that something so long can touch soon: where it begins, and how far it goes. */
export const under = (
  x: number,
  z: number,
  vx: number,
  vz: number,
  reach: number,
): [number, number, number, number] => [
  Math.min(x, x + vx) - reach,
  Math.min(z, z + vz) - reach,
  Math.abs(vx) + 2 * reach,
  Math.abs(vz) + 2 * reach,
];
export const longOf = ({ boxes }: Pick<Thrown, "boxes">): number =>
  Math.max(...boxes.map(([x, y, z, wide, high, deep]) => Math.hypot(x, y, z) + Math.hypot(wide, high, deep)));
/** What stands in the streets, once it has been hit. */
export const things = (
  R: Engine,
  world: Rapier.World,
  floor: (x: number, z: number) => number | null,
  water: Level = () => null,
) => {
  const all = new Map<number, Body>(),
    fresh = new Map<number, Point[]>(),
    awake = (): Body[] => [...all.values()].filter((b) => !b.lies);
  /** The thin end of a post would slip through the ground, which is a mere surface, and stay stuck in it. */
  const lifts = ({ body, rim, thick }: Body): void => {
    const p = body.translation(),
      { x: a, y: b, z: c, w } = body.rotation();
    let deep = 0;
    for (let k = 0; k < rim.length; k += 3) {
      const x = rim[k],
        y = rim[k + 1],
        z = rim[k + 2],
        e = 2 * (b * z - c * y),
        f = 2 * (c * x - a * z),
        g = 2 * (a * y - b * x),
        up = p.y + y + w * f + c * e - a * g - thick;
      if (up > p.y || up > p.y + own.rises - deep) continue;
      const ground = floor(p.x + x + w * e + b * g - c * f, p.z + z + w * g + a * f - b * e);
      if (ground !== null) deep = Math.max(deep, ground - up);
    }
    if (deep < own.sinks || deep > own.rises) return;
    const v = body.linvel();
    body.setTranslation({ x: p.x, y: p.y + deep, z: p.z }, true);
    if (v.y < 0) body.setLinvel({ x: v.x, y: 0, z: v.z }, true);
  };
  const drop = (slot: number): void => {
    const had = all.get(slot);
    if (had) {
      world.removeRigidBody(had.body);
      all.delete(slot);
      fresh.delete(slot);
    }
  };
  return {
    all,
    drop,
    alive: (): number => awake().length,
    /** Once, before its first step: out of whatever is already in it. */
    shifts: (frees: (points: readonly Point[]) => { x: number; z: number }): void => {
      for (const [slot, points] of fresh) {
        const by = frees(points),
          { body } = all.get(slot)!,
          p = body.translation();
        if (by.x || by.z) body.setTranslation({ x: p.x + by.x, y: p.y, z: p.z + by.z }, true);
      }
      fresh.clear();
    },
    begin: (slot: number, thing: Thrown, fills?: Fills): void => {
      drop(slot);
      const { at, boxes, kilos, speed, hit, round = false } = thing,
        { low, points, rim: edges } = feet(thing),
        rim = round ? lineOf(boxes) : edges,
        thick = round ? Math.max(...boxes.map((b) => capsuleOf(b).r)) : 0,
        body = world.createRigidBody(
          R.RigidBodyDesc.dynamic()
            .setTranslation(...at)
            .setLinearDamping(round ? own.rolls.slows : own.slows)
            .setAngularDamping(round ? own.rolls.turns : own.turns)
            .setCcdEnabled(!round),
        ),
        whole = boxes.reduce((sum, b) => sum + b[10], 0);
      for (const box of boxes) {
        const [x, y, z, wide, high, deep, a, b, c, w, share] = box,
          { long, half, r } = capsuleOf(box),
          dressed = (d: Rapier.ColliderDesc, group: number): Rapier.ColliderDesc =>
            d
              .setFriction(round ? own.rolls.grip : own.grip)
              .setRestitution(own.bounce)
              .setCollisionGroups(group);
        world.createCollider(
          dressed(
            round
              ? R.ColliderDesc.capsule(half, r)
              : R.ColliderDesc.cuboid(Math.max(own.least, wide), Math.max(own.least, high), Math.max(own.least, deep)),
            round ? LOG : THING,
          )
            .setTranslation(x, y, z)
            .setRotation(round ? after([a, b, c, w], LONG[long]) : { x: a, y: b, z: c, w })
            .setMass((kilos * share) / whole),
          body,
        );
      }
      if (round)
        for (let k = 0; k < rim.length; k += 3)
          world.createCollider(
            R.ColliderDesc.ball(thick)
              .setTranslation(rim[k], rim[k + 1], rim[k + 2])
              .setMass(0)
              .setFriction(own.grip)
              .setRestitution(own.bounce)
              .setCollisionGroups(SPOT),
            body,
          );
      body.applyImpulseAtPoint(
        { x: speed[0] * kilos, y: speed[1] * kilos, z: speed[2] * kilos },
        { x: hit[0], y: hit[1], z: hit[2] },
        true,
      );
      const v = body.linvel(),
        w = body.angvel(),
        [i, j, l] = [hit[0] - at[0], hit[1] - at[1], hit[2] - at[2]],
        much = Math.hypot(...speed),
        there =
          (v.x + w.y * l - w.z * j) * speed[0] +
          (v.y + w.z * i - w.x * l) * speed[1] +
          (v.z + w.x * j - w.y * i) * speed[2],
        by = there > 0 ? Math.min(1, (much * much) / there) : 1;
      body.setLinvel({ x: v.x * by, y: v.y * by, z: v.z * by }, true);
      body.setAngvel({ x: w.x * by, y: w.y * by, z: w.z * by }, true);
      all.set(slot, {
        body,
        age: 0,
        calm: 0,
        lies: false,
        rests: false,
        pile: thing.pile,
        ground: low,
        least: Math.max(own.least, Math.min(...boxes.map((b) => Math.min(b[3], b[4], b[5])))),
        rim,
        thick,
        reach: reachOf(rim) + thick,
        most: round ? own.rolls.most : own.most,
        dips: dipsOf(
          boxes.map(([x, y, z, wide, high, deep, a, b, c, w, share]) => ({
            at: [x, y, z],
            half: [wide, high, deep],
            turn: [a, b, c, w],
            kilos: (kilos * share) / whole,
          })),
          thing.dense ?? sea.things,
        ),
        wet: 0,
        soaked: 0,
        fills,
      });
      if (!thing.rode) fresh.set(slot, points);
    },
    fastest: (): number => {
      let most = 0;
      for (const { body, lies } of all.values())
        if (!lies) {
          const { x, y, z } = body.linvel();
          most = Math.max(most, Math.hypot(x, y, z));
        }
      return most;
    },
    /** What is in the water is lifted by it. A car fills while it floats, and first at its heavy end. */
    before: (dt: number): void => {
      for (const b of all.values()) {
        if (b.lies) continue;
        const { body, dips, reach, soaked, fills } = b,
          p = body.translation(),
          level = water(p.x, p.z);
        b.wet =
          level === null || p.y - reach > level
            ? 0
            : buoys(
                body,
                dips,
                water,
                dt,
                fills && ((x) => Math.min(1, (soaked / fills.over) * (x > 0 ? 1 / fills.nose : 1))),
              );
        if (b.wet) b.soaked += dt;
      }
    },
    /** After each small step: who is quiet for a while lies, and nothing goes under the street. */
    after: (dt: number): void => {
      for (const b of all.values()) {
        if (b.lies) continue;
        const v = b.body.linvel(),
          w = b.body.angvel(),
          p = b.body.translation(),
          known = floor(p.x, p.z);
        b.age += dt;
        if (b.thick && !b.wet) {
          const spin = Math.hypot(w.x, w.y, w.z),
            left = Math.max(0, 1 - (own.rolls.holds * dt) / (spin || 1));
          w.x *= left;
          w.y *= left;
          w.z *= left;
          b.body.setAngvel(w, false);
        }
        b.calm = Math.hypot(v.x, v.y, v.z) < own.calm && Math.hypot(w.x, w.y, w.z) < own.spins ? b.calm + dt : 0;
        b.ground = known ?? b.ground;
        if (p.y < b.ground + (known === null ? b.least : -own.deep)) {
          b.body.setTranslation({ x: p.x, y: b.ground + (known === null ? b.least : own.deep), z: p.z }, true);
          b.body.setLinvel({ x: v.x * (known === null ? 1 : 0.4), y: 0, z: v.z * (known === null ? 1 : 0.4) }, true);
        }
        if (known !== null) lifts(b);
        b.rests = b.soaked
          ? b.calm > own.rests || b.soaked > (b.fills?.over ?? 0) + sea.most
          : b.calm > own.rests || b.age > b.most;
        b.lies = b.rests && (b.pile === undefined || b.soaked > 0);
      }
      for (const b of all.values())
        if (b.rests && !b.lies && ![...all.values()].some((o) => o.pile === b.pile && !o.rests && !o.soaked))
          b.lies = true;
    },
    write: (out: Float32Array, at: number, row: number): void => {
      for (const [slot, { body, lies }] of all) {
        const { x, y, z } = body.translation(),
          q = body.rotation(),
          v = body.linvel();
        out.set([lies ? 2 : 1, x, y, z, q.x, q.y, q.z, q.w, v.x, v.z], at + slot * row);
      }
    },
    /** What lies has been told once and is drawn by the street again. */
    clears: (): void => {
      for (const [slot, { lies }] of [...all]) if (lies) drop(slot);
    },
  };
};
