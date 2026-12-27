import { me, uni } from "../core/core";
import type { Folk, Order, Person } from "../people/folk";
import { long } from "../games/zombies/soul.ts";
import { cover, type Exit, heads, type Map as Known, mapped, nearest, reacts, type Way } from "./flight.ts";
import type { Inside } from "./index";
import { spotOf } from "./lanes.ts";
import type { Ramp } from "./plan.ts";
import type { Public } from "./public";

/** Somebody who heard a shot in a house. `act` is what he is drawn doing since `turned`; the row belongs to whoever draws him. */
export interface Plight {
  does: "hears" | "runs" | "ducks" | "hit";
  since: number;
  own: number /** The crowd moves him, not this file. */;
  walks: boolean;
  staff: boolean;
  child: boolean;
  way: Way | null;
  through: boolean;
  to: readonly [number, number] | null;
  x: number;
  y: number;
  z: number;
  face: number;
  high: number;
  pace: number;
  act: "stand" | "jog" | "squat" | "struck" | "holds";
  turned: number;
  gone: boolean;
  shown?: string;
  row?: number[];
}
/** Everybody on one floor: those who walk about and those who have a place. */
export interface Souls {
  folk: Folk | null;
  standers: Public | null;
}
const HEARS = 48,
  SOON = 0.12,
  LATE = 0.8,
  PACE = 3.2,
  SMALL = 2.5,
  TURNS = 9,
  NEAR = 0.9,
  OUT = 0.45,
  APART = 0.55,
  ROOM = 1.3,
  LOW = 9,
  QUIET = 6,
  STAFF = 70,
  FORGETS = 90,
  MOVED = 14,
  SLICE = 2.5,
  /** So long whoever comes nearer sees that something is wrong, asked every so often. */ WARY = 45,
  EVERY = 0.6,
  INNER = 2.4,
  BESIDE = 1.2;
const all = new Map<object, Plight>();
let house: Inside | null = null,
  floor = 0,
  map: Known | null = null,
  work: Generator<"more", Known> | null = null,
  bang = -Infinity,
  left = 0,
  /** When he last looked who else has come near. */ asked = 0;
const clear = (): void => {
  all.clear();
  house = map = work = null;
  bang = -Infinity;
};
/** One end of an escalator or a stair: whoever takes it comes out at the other end. */
const ends = (one: Inside, { levels, low, high }: Ramp, level: number): Exit => {
  const up = levels[0] === level,
    [from, to] = up ? [low, high] : [high, low],
    wide = Math.hypot(to[0] - from[0], to[1] - from[1]) || 1,
    rise = one.walk.story(levels[up ? 1 : 0]).floor - one.walk.story(level).floor;
  return {
    at: [from[0] - ((to[0] - from[0]) / wide) * BESIDE, from[1] - ((to[1] - from[1]) / wide) * BESIDE],
    out: to,
    rise,
  };
};
/** The doors of a floor, and its stairs where it has none. */
const exits = (one: Inside, level: number): Exit[] => {
  const doors = one.plan.doors
    .filter((d) => d.level === level)
    .map((d) => ({
      at: spotOf(d, 0, -d.run - INNER),
      out: spotOf(d, 0, 0),
      rise: d.street - one.walk.story(level).floor,
    }));
  return doors.length ? doors : one.plan.ramps.filter((r) => r.levels.includes(level)).map((r) => ends(one, r, level));
};
const begins = (one: Inside, z: number): void => {
  const story = one.walk.near(z),
    rooms = story.rooms;
  if (house !== one) clear();
  house = one;
  floor = story.level;
  map = null;
  work = mapped(
    me.x,
    me.y,
    {
      ground: (x, y) => one.walk.ground(x, y, story.floor) === story.floor,
      walls: [...story.walls, ...story.rails, ...rooms.flatMap((r) => (r.shut ? r.front : [...r.solid, ...r.glass]))],
      posts: (x, y) => one.posts(x, y, story.floor),
    },
    exits(one, story.level),
  );
};
const does = (p: Plight, act: Plight["act"]): void => {
  if (p.act === act) return;
  p.act = act;
  p.turned = uni.uT.value;
};
const decides = (p: Plight, known: Known): void => {
  const found = nearest(known.ways, p, me);
  if (reacts({ staff: p.staff, child: p.child, leaves: found !== null, own: p.own }) === "runs") {
    p.does = "runs";
    p.way = found?.way ?? null;
    return;
  }
  p.does = "ducks";
  p.to = p.staff || !house ? null : cover(house.posts(p.x, p.y, p.z), known.open, p, me);
};
/** Where somebody goes now, as a direction; null when he stays where he is. */
const course = (p: Plight, x: number, y: number): number | null => {
  const towards = ([a, b]: readonly [number, number], within: number): number | null =>
    Math.hypot(a - x, b - y) < within ? null : Math.atan2(b - y, a - x);
  if (p.does === "ducks" && p.to) return towards(p.to, 0.2);
  if (p.does !== "runs" || !p.way) return null;
  if (!p.through && Math.hypot(p.way.at[0] - x, p.way.at[1] - y) < NEAR) p.through = true;
  if (p.through) {
    const [ax, ay] = p.way.at,
      [bx, by] = p.way.out,
      wide = Math.hypot(bx - ax, by - ay) || 1;
    p.high = p.way.rise * Math.max(0, Math.min(1, ((x - ax) * (bx - ax) + (y - ay) * (by - ay)) / wide / wide));
    const way = towards(p.way.out, OUT);
    if (way === null) p.gone = true;
    return way;
  }
  return heads(p.way, x, y);
};
/** What he is drawn doing, from what he does and whether he moves. */
const shows = (p: Plight, goes: boolean): void => {
  if (p.does === "hit") does(p, uni.uT.value - p.since < long("struck") ? "struck" : "holds");
  else if (goes) does(p, "jog");
  else does(p, "squat");
};
const moves = (p: Plight, dt: number): void => {
  const way = course(p, p.x, p.y);
  shows(p, way !== null);
  if (way === null) return;
  let dx = Math.cos(way),
    dy = Math.sin(way);
  for (const o of all.values()) {
    const far = Math.hypot(p.x - o.x, p.y - o.y);
    if (o !== p && !o.gone && far < APART && far > 1e-3 && Math.abs(o.z - p.z) < 1) {
      dx += ((p.x - o.x) / far) * 0.7;
      dy += ((p.y - o.y) / far) * 0.7;
    }
  }
  const off = Math.hypot(p.x - me.x, p.y - me.y);
  if (off < ROOM && off > 1e-3) {
    dx += (p.x - me.x) / off;
    dy += (p.y - me.y) / off;
  }
  const long = Math.hypot(dx, dy) || 1,
    x = p.x + (dx / long) * p.pace * dt,
    y = p.y + (dy / long) * p.pace * dt,
    free = p.through || !p.way || !p.way.open(p.x, p.y) || p.way.open(x, y),
    turn = Math.atan2(Math.sin(way - p.face), Math.cos(way - p.face));
  p.x = free ? x : p.x + Math.cos(way) * p.pace * dt;
  p.y = free ? y : p.y + Math.sin(way) * p.pace * dt;
  p.face += Math.max(-TURNS * dt, Math.min(TURNS * dt, turn));
};
const plight = (
  who: { x: number; y: number; z: number; face: number },
  own: number,
  { walks = false, staff = false, child = false },
): Plight => ({
  does: "hears",
  since: uni.uT.value + SOON + (LATE - SOON) * ((own * 0.7548) % 1),
  own,
  walks,
  staff,
  child,
  way: null,
  through: false,
  to: null,
  x: who.x,
  y: who.y,
  z: who.z,
  face: who.face,
  high: 0,
  pace: (child ? SMALL : PACE) * (0.9 + 0.25 * ((own * 0.618) % 1)),
  act: "stand",
  turned: -1,
  gone: false,
});
/** Everybody on his floor who is near enough and does not know yet. */
const frightens = (one: Inside, z: number): void => {
  const { folk, standers } = one.souls(z),
    level = one.walk.near(z).floor,
    near = (p: { x: number; y: number; z: number }): boolean =>
      Math.hypot(p.x - me.x, p.y - me.y) < HEARS && Math.abs(p.z - level) < 2;
  asked = uni.uT.value;
  for (const s of standers?.souls() ?? []) if (!all.has(s.who) && near(s)) all.set(s.who, plight(s, s.own, s));
  for (const p of folk?.people ?? [])
    if (folk && !all.has(p) && !folk.parts.get(p)?.lead && !guards?.is(p) && near(p))
      all.set(p, plight(p, p.own, { walks: true, child: folk.child(p) }));
};
/** The police in a house: they are in its crowd, but they obey somebody else. */
interface Guards {
  is: (p: Person) => boolean;
  order: (p: Person) => Order | null;
  placed: () => void;
}
let guards: Guards | null = null;
/** What everybody in a house does after a shot in it: one house at a time, the one he is in. They come back when he has been away for a while. */
export const panic = {
  /** He holds a weapon here: the ways out are looked for before anybody needs them. */
  readies: (one: Inside, z: number): void => {
    const level = one.walk.near(z).level;
    if (house === one && floor === level && (work || (map && Math.hypot(map.x - me.x, map.y - me.y) < MOVED))) return;
    begins(one, z);
  },
  bangs: (one: Inside, z: number): void => {
    panic.readies(one, z);
    bang = uni.uT.value;
    frightens(one, z);
  },
  hits: (who: object, at: { x: number; y: number; z: number; face: number; own: number }, walks: boolean): void => {
    const p = all.get(who) ?? plight(at, at.own, { walks });
    Object.assign(p, { does: "hit", since: uni.uT.value, to: null, through: false });
    all.set(who, p);
  },
  /** A shot went right past him. */
  ducks: (who: object): void => {
    const p = all.get(who);
    if (p && p.does !== "hit" && !p.through && !p.gone)
      Object.assign(p, { does: "ducks", since: uni.uT.value, to: null });
  },
  step: (dt: number, now: Inside | null): void => {
    if (!house) return;
    const t = uni.uT.value,
      from = performance.now();
    if (now === house) left = t;
    else if (t - left > FORGETS || (bang < 0 && t - left > QUIET)) {
      clear();
      return;
    }
    while (work && performance.now() - from < SLICE) {
      const got = work.next();
      if (got.done) {
        map = got.value;
        work = null;
      }
    }
    if (!all.size) return;
    if (now === house && t - bang < WARY && t - asked > EVERY) frightens(house, house.walk.story(floor).floor);
    for (const [who, p] of all) {
      if (p.gone) continue;
      if (p.does === "hears" && t >= p.since && map) decides(p, map);
      if (p.does === "ducks" && !p.staff && map && t - p.since > LOW + (p.own % 8) && t - bang > QUIET) {
        const found = nearest(map.ways, p, me);
        if (found) Object.assign(p, { does: "runs", way: found.way, to: null });
      }
      if (p.does === "ducks" && p.staff && t - bang > STAFF) {
        all.delete(who);
        continue;
      }
      if (!p.walks && t >= p.since) moves(p, dt);
    }
  },
  of: (who: object): Plight | undefined => all.get(who),
  /** Who comes in after him, until they are asked to leave. */
  guarded: (by: Guards | null): void => {
    guards = by;
  },
  placed: (): void => guards?.placed(),
  /** What is open on his floor, and the ways out of it; null until it is known. */
  known: (): Known | null => map,
  /** The same for somebody who walks about: the crowd moves him itself. */
  order: (p: Person): Order | null => {
    const own = all.get(p),
      t = uni.uT.value;
    if (!own && guards) return guards.order(p);
    if (!own || t < own.since) return null;
    if (own.gone) return { act: "jog", pace: own.pace, gone: true, into: true };
    const way = course(own, p.x, p.y);
    Object.assign(own, { x: p.x, y: p.y, face: p.face });
    shows(own, way !== null);
    if (way === null) return { act: own.act, since: own.turned, ...(own.does === "hit" && { lies: true }) };
    return {
      act: "jog",
      pace: own.pace,
      to: [Math.cos(way), Math.sin(way)],
      ...(own.through && { into: true, high: own.high }),
    };
  },
  /** Nobody comes into a house where somebody shoots. */
  shut: (one: { scene: unknown }): boolean => house !== null && bang > 0 && house.scene === one.scene,
  /** Those who run and are no walkers, for the doors. */
  runs: (one: { scene: unknown }): Iterable<{ x: number; y: number }> =>
    house?.scene === one.scene ? [...all.values()].filter((p) => p.does === "runs" && !p.gone) : [],
};
