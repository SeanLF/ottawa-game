import { Matrix4, Quaternion, Vector3 } from "three";
import table from "../physics/things.json" with { type: "json" };
import type { Box, Thrown } from "../physics/things.ts";
import type { Does } from "./rule.ts";
import type { Slab } from "./slabs.ts";

/** One drawn part of a thing: its matrix as it stood (columns, y up), and the boxes that fill its shape. */
export interface Piece {
  place: ArrayLike<number>;
  slabs: readonly Slab[];
}
/** Who throws things: the physics of the page. */
export interface Throws {
  throws: (thing: Thrown, then: (lies: boolean, out: Float32Array, at: number) => void) => number | null;
  leaves: (slot: number) => void;
}
/** The blow: how fast it makes the thing (m/s), the way on the map, and how heavy what gives it is. */
export interface Blow {
  speed: number;
  dx: number;
  dy: number;
  heavy: number;
}
const { tears, high: HIGH, most, sinks, slow, leans, springs, pieces, kilos, topples, dense: densest } = table,
  LIFTS = 0.05,
  LEAST = 0.01,
  GRAVITY = 9.81,
  /** A little more than just enough, and never a leap. */ SURE = 1.3,
  LEAP = 6;
export const kilosOf = (name: string): number => (kilos as Record<string, number>)[name] ?? 60;
/** Its weight as a share of the water it pushes away: what is over one sinks. */
export const denseOf = (name: string): number | undefined => (densest as Record<string, number>)[name];
/** What is in the ground only bends as long as the blow is slow. */
export const isTorn = (does: Does, speed: number): boolean => does !== "bends" || speed >= tears;
/** How fast a thing leaves whoever drives into it: something light a little faster than him, something as heavy as he is at half his speed. */
export const leavesAt = (speed: number, heavy: number, kilo: number): number =>
  speed *
  (Number.isFinite(heavy) ? Math.min(springs, (((2 * heavy) / (heavy + kilo)) * springs) / 2 + (springs - 1) / 2) : 1);
/** How fast a push high up has to be to tip something `tall` over an edge that is `half` its width away. */
const tipsAt = (tall: number, half: number): number => {
  const rise = Math.hypot(half, tall / 2) - tall / 2,
    turns = (4 * half * half + tall * tall) / 12,
    arm = tall * (leans - 0.5);
  return (Math.sqrt((2 * GRAVITY * rise) / turns) * (turns + arm * arm)) / arm;
};
/** Whether a flying thing brings down one that stands: its energy in kilojoules against what that one holds. */
export const fellsToo = (kilo: number, speed: number, holds: number): boolean =>
  (kilo * speed * speed * topples) / 2000 > holds;
interface Cut {
  at: Vector3;
  boxes: { at: Vector3; half: [number, number, number]; turn: [number, number, number, number]; room: number }[];
  room: number;
}
const matrix = new Matrix4(),
  spot = new Vector3(),
  size = new Vector3(),
  turn = new Quaternion();
/** Slices of one shape are as heavy as each other: the arm of a lamp takes much room and weighs no more than its post. */
const cut = ({ place, slabs }: Piece): Cut => {
  matrix.fromArray(place as number[]).decompose(spot, turn, size);
  const boxes = slabs.map(({ low, high }) => {
      const half = [0, 1, 2].map((k) => Math.max(LEAST, ((high[k] - low[k]) / 2) * Math.abs(size.getComponent(k)))) as [
        number,
        number,
        number,
      ];
      return {
        at: new Vector3((low[0] + high[0]) / 2, (low[1] + high[1]) / 2, (low[2] + high[2]) / 2).applyMatrix4(matrix),
        half,
        turn: [turn.x, turn.y, turn.z, turn.w] as [number, number, number, number],
        room: half[0] * half[1] * half[2],
      };
    }),
    least = Math.min(...boxes.map((b) => b.room));
  for (const b of boxes) b.room = least;
  return {
    at: boxes.reduce((sum, b) => sum.addScaledVector(b.at, 1 / boxes.length), new Vector3()),
    boxes,
    room: least * boxes.length,
  };
};
/** Which parts fly together: all of them, or for what breaks each of the larger ones by itself with the small ones that are nearest to it. */
export const heaps = (cuts: readonly Pick<Cut, "at" | "room">[], breaks: boolean): number[][] => {
  const order = cuts.map((_, k) => k).sort((a, b) => cuts[b].room - cuts[a].room);
  if (!breaks || cuts.length < 2) return [order];
  const seeds = order.slice(0, pieces),
    out = seeds.map((k) => [k]);
  for (const k of order.slice(pieces)) {
    let best = 0;
    for (let n = 1; n < seeds.length; n += 1)
      if (cuts[seeds[n]].at.distanceToSquared(cuts[k].at) < cuts[seeds[best]].at.distanceToSquared(cuts[k].at))
        best = n;
    out[best].push(k);
  }
  return out;
};
/** The bodies of a thing that gives way. `floor` is the height of the ground under it. */
export const bodiesOf = (
  all: readonly Piece[],
  kilo: number,
  does: Does,
  blow: Blow,
  floor: number,
  dense?: number,
): { parts: number[]; thing: Thrown }[] => {
  const cuts = all.map(cut),
    whole = cuts.reduce((sum, c) => sum + c.room, 0),
    leaves = leavesAt(blow.speed, blow.heavy, kilo);
  let top = floor,
    half = 0;
  for (const { boxes } of cuts)
    for (const { at, half: sides } of boxes) {
      top = Math.max(top, at.y + Math.max(...sides) * 0.8);
      half = Math.max(half, Math.abs(blow.dx) * sides[0] + Math.abs(blow.dy) * sides[2]);
    }
  const speed =
    Number.isFinite(blow.heavy) || does === "breaks"
      ? leaves
      : Math.max(leaves, Math.min(LEAP, tipsAt(top - floor, half) * SURE));
  return heaps(cuts, does === "breaks").map((parts, n) => {
    const room = parts.reduce((sum, k) => sum + cuts[k].room, 0),
      at = parts.reduce((sum, k) => sum.addScaledVector(cuts[k].at, cuts[k].room / room), new Vector3()),
      own = ((n * 0.6180339887 + 0.31) % 1) * 2 - 1,
      spread = does === "breaks" ? own * 0.22 : 0,
      dx = blow.dx * Math.cos(spread) - blow.dy * Math.sin(spread),
      dy = blow.dx * Math.sin(spread) + blow.dy * Math.cos(spread),
      much = speed * (does === "breaks" ? 1 - 0.25 * Math.abs(own) : 1),
      tall = top - floor,
      meets =
        blow.speed < slow
          ? floor + tall * leans
          : Math.min(at.y + tall * sinks, floor + Math.min(HIGH, tall * most) + Math.min(HIGH, tall) * sinks);
    return {
      parts,
      thing: {
        at: [at.x, at.y, at.z],
        boxes: parts.flatMap((k) =>
          cuts[k].boxes.map(
            ({ at: p, half, turn: q, room: own }): Box => [p.x - at.x, p.y - at.y, p.z - at.z, ...half, ...q, own],
          ),
        ),
        kilos: Math.max(1, (kilo * room) / whole),
        speed: [dx * much, speed * LIFTS, -dy * much],
        hit: [at.x - dx * 0.1, meets, at.z + dy * 0.1],
        dense,
      },
    };
  });
};
/** A thing that flies: the matrix of each of its parts as the physics says, and whether all of it lies. */
export interface Flight {
  places: Float32Array[];
  lies: () => boolean;
  drops: () => void /** Where its largest piece is on the map, and which way it goes how fast. */;
  now: { x: number; y: number; vx: number; vy: number };
}
/** Lets a thing fly, or gives null when the physics has no room for it. */
export const flight = (
  world: Throws,
  all: readonly Piece[],
  kilo: number,
  does: Does,
  blow: Blow,
  floor: number,
  dense?: number,
): Flight | null => {
  const from = all.map(({ place }) => Array.from(place)),
    places = from.map((place) => Float32Array.from(place)),
    open = new Map<number, number>(),
    now = { x: 0, y: 0, vx: blow.dx * blow.speed, vy: blow.dy * blow.speed },
    moved = new Matrix4(),
    back = new Matrix4(),
    bodies = bodiesOf(all, kilo, does, blow, floor, dense);
  for (const [n, { parts, thing }] of bodies.entries()) {
    const [x, y, z] = thing.at,
      slot = world.throws(thing, (lies, out, o) => {
        matrix
          .compose(
            spot.set(out[o], out[o + 1], out[o + 2]),
            turn.set(out[o + 3], out[o + 4], out[o + 5], out[o + 6]),
            size.set(1, 1, 1),
          )
          .multiply(back.makeTranslation(-x, -y, -z));
        for (const k of parts) moved.fromArray(from[k]).premultiply(matrix).toArray(places[k]);
        if (n === 0) {
          now.x = out[o];
          now.y = -out[o + 2];
          now.vx = out[o + 7];
          now.vy = -out[o + 8];
        }
        if (lies) open.delete(n);
      });
    if (slot === null) {
      for (const s of open.values()) world.leaves(s);
      return null;
    }
    if (n === 0) {
      now.x = x;
      now.y = -z;
    }
    open.set(n, slot);
  }
  return {
    places,
    now,
    lies: () => open.size === 0,
    drops: () => {
      for (const s of open.values()) world.leaves(s);
      open.clear();
    },
  };
};
