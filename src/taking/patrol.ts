import { z } from "zod";
import raw from "./patrol.json" with { type: "json" };
import { fits, type Helm, paddle, type Water } from "../water/helm.ts";
import type { Flooded } from "../water/flood.ts";
import { byGrave, GRAVE } from "./grave.ts";
import { type Hull, meets, type Size } from "./pilot.ts";

const much = z.number().positive();
export const patrol = z
  .strictObject({
    why: z.string(),
    leaves: much.int(),
    begins: much,
    from: z.tuple([much, much]),
    again: much,
    boat: z.strictObject({ long: much, wide: much, pace: much, push: much, turn: much, drag: much }),
    after: much.max(1),
    corners: much,
    brakes: much,
    eyes: much,
    keeps: much,
    near: much,
    holds: much,
    beside: much,
    hits: much.int(),
    stays: much,
    waits: much,
    ashore: much,
    gone: much,
    grave: much.min(70),
    stuck: much,
    backs: much,
    shoves: much,
    heavy: much,
    weighs: z.strictObject({ canoe: much, kayak: much, rowing: much, tour: much, "police-boat": much }),
    flood: z.strictObject({ cell: much, reach: much, each: much.int(), again: much }),
  })
  .refine(
    (p) => p.from[0] < p.from[1] && p.from[1] < p.flood.reach && p.gone < p.flood.reach,
    "it starts and leaves on the water that is known",
  )
  .parse(raw);
interface Spot {
  x: number;
  y: number;
}
/** `comes` until he is caught, `waits` at the bank while he is ashore, `home` when nobody needs it, `drifts` with a dead motor. */
type Does = "comes" | "waits" | "home" | "drifts";
interface Launch {
  at: Helm;
  does: Does;
  since: number;
  hits: number /** When it last saw him, and where. */;
  saw: number;
  last: Spot /** Since when it lies beside him. */;
  near: number | null /** For how long it has not come on; which way out it takes, and until when. */;
  stuck: number;
  how: number;
  way: number;
  backs: number;
}
export interface Patrol {
  /** Since when he is wanted on the water. */ since: number | null /** Before that no other one comes. */;
  next: number;
  launch: Launch | null;
}
export const NONE: Patrol = { since: null, next: -Infinity, launch: null };
/** `heavy`: what he and his boat weigh; `long` and `wide` are 0 for a swimmer. */
export interface Him extends Spot {
  z: number;
  face: number;
  v: number;
  long: number;
  wide: number;
  heavy: number /** So fast his boat can go here. */;
  pace: number;
  afloat: boolean;
  leaves: number;
}
export interface River {
  water: Water;
  flood: Flooded /** Nothing stands between the two. */;
  clear: (from: Spot & { z: number }, to: Spot & { z: number }) => boolean /** He would see it appear there. */;
  inView: (p: Spot) => boolean;
}
export interface Out {
  patrol: Patrol;
  sees: boolean /** It has had him beside it for long enough. */;
  has: boolean;
  came: boolean /** What a blow does to his boat: metres, and a turn to the left. */;
  push: { x: number; y: number; spin: number } | null;
}
const SIZE: Size = { front: patrol.boat.long / 2, rear: -patrol.boat.long / 2, wide: patrol.boat.wide },
  wrap = (a: number): number => Math.atan2(Math.sin(a), Math.cos(a)),
  clamp = (v: number, a: number, b: number): number => Math.min(b, Math.max(a, v)),
  off = (a: Spot, b: Spot): number => Math.hypot(a.x - b.x, a.y - b.y);
/** The water on which it may go: not near the War Memorial. */
export const allowed =
  (water: Water): Water =>
  (x, y) =>
    byGrave({ x, y }, patrol.grave) ? null : water(x, y);
/** How far a place is from its hull. */
export const gap = ({ x, y, face }: Pick<Helm, "x" | "y" | "face">, p: Spot): number => {
  const c = Math.cos(face),
    s = Math.sin(face),
    dx = p.x - x,
    dy = p.y - y;
  return Math.hypot(
    Math.max(0, Math.abs(dx * c + dy * s) - SIZE.front),
    Math.max(0, Math.abs(dy * c - dx * s) - SIZE.wide / 2),
  );
};
/** Where it begins: rather far than near, and never where he would see it appear. */
const starts = ({ flood, inView, water }: River, him: Him, toss: () => number): Helm | null => {
  const all = flood.between(...patrol.from).filter((p) => off(p, GRAVE) > patrol.grave && !inView(p));
  for (let k = 0; k < 6 && all.length; k += 1) {
    const [p] = all.splice(Math.floor(toss() * all.length), 1),
      level = water(p.x, p.y),
      at = level === null ? null : { x: p.x, y: p.y, z: level, face: p.face, v: patrol.boat.pace * 0.6 };
    if (at && Math.abs(at.z - him.z) < 1.5 && fits(at, patrol.boat, water)) return at;
  }
  return null;
};
/** What they do when the hull touches something: metres a second ahead and to the side of the target, and which way it turns on the spot. */
const FREES: readonly (readonly [ahead: number, side: number, turns: number])[] = [
    [-1.4, 0.6, 0],
    [0, 0.6, 0],
    [-1.4, 0, 0],
    [0, 0, 1],
    [1.4, 0, 0],
    [0, -0.6, 0],
    [0, 0, -1],
  ],
  TRY = 0.25;
const freed = (at: Helm, how: number, way: number, dt: number, water: Water): Helm | null => {
  const [v, side, turns] = FREES[how],
    c = Math.cos(at.face) * dt,
    s = Math.sin(at.face) * dt,
    to = {
      ...at,
      x: at.x + c * v - s * side * way,
      y: at.y + s * v + c * side * way,
      face: at.face + turns * way * patrol.boat.turn * dt,
      v,
    };
  return fits(to, patrol.boat, water) ? to : null;
};
/** One step at the helm toward a place, at most so fast. */
const steers = (
  l: Launch,
  to: Spot | null,
  want: number,
  t: number,
  dt: number,
  water: Water,
  pace1 = patrol.boat.pace,
): Launch => {
  const { at } = l,
    boat = { ...patrol.boat, pace: pace1 };
  if (!to) return { ...l, at: paddle(at, boat, -clamp(at.v, -1, 1), 0, dt, water) };
  const turn = wrap(Math.atan2(to.y - at.y, to.x - at.x) - at.face),
    pace = Math.abs(turn) > 0.7 ? Math.min(want, patrol.corners) : want,
    way = Math.sign(turn) || 1;
  if (t < l.backs) {
    const moved = freed(at, l.how, l.way, dt, water);
    return moved ? { ...l, at: moved } : { ...l, at: { ...at, v: 0 }, backs: t };
  }
  const next = paddle(at, boat, clamp((pace - at.v) * 1.2, -1, 1), clamp(-turn * 2.4, -1, 1), dt, water),
    still = pace > 1 && off(next, at) < 0.2 * dt ? l.stuck + dt : 0;
  if (still <= patrol.stuck) return { ...l, at: next, stuck: still };
  const how = FREES.findIndex((_, k) => k > l.how && freed(at, k, way, TRY, water));
  return { ...l, at: next, stuck: 0, how, way, backs: how < 0 ? -Infinity : t + patrol.backs };
};
export const patrols = (was: Patrol, him: Him, river: River, t: number, dt: number, toss: () => number): Out => {
  const quiet = (patrol2: Patrol): Out => ({ patrol: patrol2, sees: false, has: false, came: false, push: null }),
    wanted = him.leaves >= patrol.leaves,
    since = wanted && him.afloat ? (was.since ?? t) : wanted && was.launch ? was.since : null,
    l = was.launch;
  if (!l) {
    if (since === null || !him.afloat || t - since < patrol.begins || t < was.next) return quiet({ ...was, since });
    const at = starts(river, him, toss);
    return quiet({
      ...was,
      since,
      next: at ? was.next : t + 0.5,
      launch: at && {
        at,
        does: "comes",
        since: t,
        hits: 0,
        saw: -Infinity,
        last: { x: him.x, y: him.y },
        near: null,
        stuck: 0,
        how: -1,
        way: 1,
        backs: -Infinity,
      },
    });
  }
  const far = off(l.at, him),
    leaves = far > patrol.gone || (far > 60 && !river.inView(l.at));
  if (l.does === "drifts")
    return quiet(
      t - l.since > patrol.stays && leaves
        ? { since: null, next: t + patrol.again, launch: null }
        : { ...was, since, launch: { ...l, at: paddle(l.at, patrol.boat, 0, 0, dt, river.water) } },
    );
  const eyes = wanted && far < patrol.eyes && river.clear({ ...l.at, z: l.at.z + 1 }, him),
    saw = eyes ? t : l.saw,
    knows = t - saw < patrol.keeps,
    last = eyes || knows ? { x: him.x, y: him.y } : l.last;
  const does: Does = !wanted
      ? "home"
      : him.afloat
        ? "comes"
        : l.does === "home" || far > patrol.ashore || (l.does === "waits" && t - l.since > patrol.waits)
          ? "home"
          : "waits",
    now: Launch = { ...l, saw, last, does, since: does === l.does ? l.since : t };
  if (does === "home")
    return leaves
      ? quiet({ since, next: t + patrol.again / 4, launch: null })
      : {
          ...quiet({
            ...was,
            since,
            launch: {
              ...steers(now, river.flood.toward(l.at, true), patrol.boat.pace * 0.6, t, dt, river.water),
              near: null,
            },
          }),
          sees: knows && wanted,
        };
  const c = Math.cos(him.face),
    s = Math.sin(him.face),
    side = (l.at.x - him.x) * -s + (l.at.y - him.y) * c >= 0 ? 1 : -1,
    room = (him.wide + patrol.boat.wide) / 2 + patrol.beside,
    top = Math.max(patrol.boat.pace, him.pace * patrol.after),
    lead = Math.min(2, far / top);
  /** Beside him, bow to bow, when it has him before it; else along the water. */
  const beside = { x: him.x + c * him.v * lead - s * side * room, y: him.y + s * him.v * lead + c * side * room },
    direct = eyes && far < 30 && river.water(beside.x, beside.y) !== null,
    to = direct ? beside : (river.flood.toward(l.at) ?? (eyes ? him : null)),
    left = direct ? off(l.at, beside) : Infinity;
  let next = steers(
      now,
      does === "waits" && far < 14 ? null : to,
      Math.min(top, Math.sqrt(2 * patrol.brakes * Math.max(0, left - 0.4)) + (direct ? Math.max(0, him.v) : 0)),
      t,
      dt,
      river.water,
      top,
    ),
    push: Out["push"] = null;
  if (him.afloat && him.long) {
    const hull: Hull = {
        x: him.x,
        y: him.y,
        z: him.z,
        dx: c,
        dy: s,
        front: him.long / 2,
        rear: -him.long / 2,
        wide: him.wide,
        v: him.v,
      },
      met = meets(next.at, next.at.face, SIZE, hull);
    if (met) {
      const share = patrol.heavy / (patrol.heavy + him.heavy),
        closing = Math.max(
          0,
          -(Math.cos(next.at.face) * next.at.v - c * him.v) * met.x -
            (Math.sin(next.at.face) * next.at.v - s * him.v) * met.y,
        ),
        by = met.deep + closing * patrol.shoves * dt * 10;
      push = {
        x: -met.x * by * share,
        y: -met.y * by * share,
        spin: clamp(met.at * (c * -met.y - s * -met.x) * by * share * 0.12, -0.08, 0.08),
      };
      const at = {
        ...next.at,
        x: next.at.x + met.x * met.deep * (1 - share),
        y: next.at.y + met.y * met.deep * (1 - share),
        v: next.at.v * Math.exp(-3 * dt),
      };
      next = { ...next, at: fits(at, patrol.boat, river.water) ? at : { ...next.at, v: 0 } };
    }
  }
  const lies = him.afloat && gap(next.at, him) <= patrol.near ? (next.near ?? t) : null,
    has = lies !== null && t - lies >= patrol.holds;
  return {
    patrol: { ...was, since, launch: { ...next, near: has ? null : lies } },
    sees: knows,
    has,
    came: eyes && l.saw === -Infinity,
    push,
  };
};
/** A shot has met it. Nobody on it is hurt, but its motor stops after a few. */
export const struck = (was: Patrol, t: number): Patrol => {
  const l = was.launch;
  return !l || l.does === "drifts"
    ? was
    : {
        ...was,
        launch: {
          ...l,
          hits: l.hits + 1,
          ...(l.hits + 1 >= patrol.hits && { does: "drifts" as const, since: t, near: null }),
        },
      };
};
