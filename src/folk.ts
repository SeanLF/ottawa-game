import { waiters } from "./people/waiters.ts";
import * as THREE from "three";
import { company } from "./bodies";
import { quality } from "./detail/settings";
import limits from "./visit/limits.json";
import { lots, me, uni } from "./core";
import { berth, WIDEST } from "./people/berth";
import { dry, feet, footfall, type Shore } from "./people/afoot";
import { grades, may } from "./people/level";
import type { Shut } from "./shut";
import {
  beside,
  clears,
  heads,
  type Keeps,
  keeps,
  keepsPace,
  keepUp,
  lagOf,
  narrower,
  type Shy,
  slides,
  type Spot,
  tarries,
  tucks,
  yields,
} from "./people/beside";
import { CANE, tipAt } from "./people/elder.ts";
import { CHEST, HEAD, SEAT } from "./people/parents.ts";
import { type Asks, backwards, facesHim, HURRY, retreats } from "./people/press.ts";
import { staysOf } from "./people/kinds.ts";
import { aftermath } from "./people/aftermath.ts";
import { thinks } from "./people/thinks.ts";
import { edgeOf, type Nook, type Sort } from "./people/nooks.ts";
import { attired, passes, table as attire } from "./people/attire.ts";
import { suits } from "./people/suits.ts";
import { HELD_AT, heeds, isBedded, isHeld, isLow, upright } from "./people/unhoused.ts";
import {
  bumps,
  canters,
  picks,
  slips,
  type Gait,
  gait,
  gives,
  halts,
  sideOf,
  skirts,
  walks as paces,
} from "./people/gait.ts";
import { type Gait as Hooves, gait as treads } from "./rides/gaits.ts";
import { orca } from "./people/orca.ts";
import { chillOf, rowOf } from "./people/clothes";
import { type DogAct, type Dogs, dogs } from "./people/dogs";
import { AMBLES, bolt, grazes, type Loose } from "./people/bolt.ts";
import { type Fear, frighten, type Nerves, posture } from "./people/fright";
import { gaze, sight, wrap } from "./people/gaze";
import {
  type Air,
  COLOURS,
  dated,
  doing,
  freeOf,
  HELD,
  kindFor,
  DOORED,
  LEARNT,
  ONCE,
  over,
  QUIET,
  SLOWED,
  type Member,
  type Party,
  party,
} from "./people/habits";
import { type Prop, type Props, props } from "./people/props";
import { headingTo } from "./people/steer";
import { closed, passing, type Track, track, veer } from "./people/veer";
import { alarm, type Shy as Alarm } from "./rides/alarm";
import { aside as dodge, type Rush } from "./rides/aside";
import { past } from "./past";
import { drives, roadway, walks } from "./roads";
import { skies } from "./skies";
import { runaway } from "./street/runaway";
import type { Sort as Skeleton } from "./physics/body.ts";
import type { Lent } from "./physics/fallen.ts";
import { inHand, trail } from "./street/clasp.ts";
import { witness } from "./street/witness";
import { crew, throng, tick } from "./day";
import { thronged } from "./events/mass/areas";
import { flow, layers, world as town } from "./world";

interface Way {
  kind: number;
  ends: [number, number];
  at: Float32Array;
  far: Float32Array;
  long: number;
  crowd: number;
  now?: number;
  open?: boolean;
}
export interface Person {
  drawn?: string;
  kind: number;
  x: number;
  y: number;
  z: number;
  face: number;
  size: number;
  pace: number;
  way: number;
  forth: boolean;
  s: number;
  side: number;
  act: number[];
  own: number;
  shy?: Shy /** What stands near, asked again every few frames. */;
  about?: Iterable<Near>;
}
interface Near {
  x: number;
  y: number;
  r: number;
  moving?: boolean;
  vx?: number;
  vy?: number;
}
interface Part {
  /** Seconds he has not thought about yet, while he is far away. */ owes?: number;
  habit: string;
  does: Member;
  shown: string;
  lead?: Person;
  mate?: Person;
  rolled: number;
  look: number;
  dog?: Dog;
  kid: boolean;
  nerves: Nerves;
  seen?: Alarm;
  plays: string;
  told?: Order /** What somebody pushed and let go of. */;
  stood?: { at: Person; what: string };
  track?: Track;
  gait: Gait /** How far away the last of those is who belong to him. */;
  lag: number /** Of the one he goes beside. */;
  keeps?: Keeps /** Of the one he goes before with a microphone. */;
  asks?: Asks /** Of the horse he sits on: its gait, the one before, and how fast it turns. */;
  hoofs?: { now: Hooves; was: Hooves; turns: number } /** The frame it was last here in. */;
  here: number;
}
export interface Order {
  act: string;
  since?: number;
  pace?: number;
  to?: [dx: number, dy: number];
  from?: { x: number; y: number } /** He goes backwards and keeps his face to it. */;
  backs?: boolean;
  ill?: number;
  keep?: boolean | number;
  gone?: boolean /** Whom he goes to: he keeps no distance from that one. */;
  by?: Person;
  into?: boolean;
  lies?: boolean /** How fast he gets up: 1 is as recorded. */;
  rate?: number /** The one pose that he is drawn in, whatever the act says. */;
  row?: number /** Metres above the ground: something threw them. */;
  high?: number /** On a horse of this kind: `pace` and `to` are for the horse, and its gait comes from how fast it goes. */;
  mount?: { kind: number };
}
export interface Rule {
  least: number;
  begin: (people: Person[], dt: number) => void;
  of: (p: Person) => Order | null;
  pet?: (d: Dog) => PetOrder | null;
  placed?: () => void /** While it says so nobody new comes. */;
  shut?: () => boolean;
}
export interface PetOrder {
  act: DogAct;
  since?: number;
  back?: boolean;
  pace?: number;
  to?: [dx: number, dy: number];
  ill?: number;
  gone?: boolean;
}
export interface Dog {
  x: number;
  y: number;
  z: number;
  face: number;
  breed: number;
  own: number;
  size: number;
  act: "walk" | "run" | "stand" | "sniff";
  from?: { x: number; y: number };
}
interface World extends Shore {
  variety?: () => boolean;
  height: (x: number, y: number) => number | null;
  low?: (x: number, y: number) => number | null /** Roads for cars alone. */;
  shut?: Shut;
  on?: (x: number, y: number, z: number) => number | null;
  solid: (x: number, y: number) => unknown;
  track?: (x: number, y: number, room: number) => boolean;
  posts?: (x: number, y: number) => Iterable<{ x: number; y: number; r: number; moving?: boolean }>;
  rush?: () => Rush | null /** Places at house fronts. */;
  nooks?: (x: number, y: number, far: number, sort: Sort) => Nook[];
  lure?: (
    chance: () => number,
    x: number,
    y: number,
    stand: (far: number) => number,
    fit: (x: number, y: number) => boolean,
  ) => { x: number; y: number } | null;
}
const LEAN = new THREE.Euler(-0.16, 0, 0.06),
  LONG = 0.65,
  REACH = 150,
  GRID = 64,
  KERB = 2.2,
  BOLT = 5,
  EACH = 4,
  FIRST = 8,
  /** Two who walk, somebody and one who stands, somebody and him, and a circle that is in the way: metres between the middles. */ PASS = 0.55,
  ROUND = 0.75,
  HIM = 0.85,
  /** And a horse and him. */ HORSE = 2.1,
  SKIN = 0.27,
  SIGHT = 5,
  CLOSEST = 10,
  SOON = 1.3,
  ELBOW = 0.5,
  RUNS = 1.7,
  FADES = 4,
  NOWAY = { x: 0, y: 0 },
  STARTS = 0.2,
  ENDS = 0.12,
  /** How nimble somebody is with a child by the hand. */ LEADS = 0.6,
  /** Nobody appears nearer than this to somebody else. */ APART = 1.6,
  /** And somebody who catches up. */ CATCHES = 1.15,
  /** How fast whoever hears a gong gets out of the way. */ HEEDS = 1.7,
  /** The same movement standing still. */ STILL: Record<string, string> = {
    walk: "stand",
    umbrella: "umbrella-stand",
    leash: "leash-stand",
    cane: "cane-stand",
    rolls: "rolls-stand",
    shoulders: "shoulders-stand",
    asks: "asks-stand",
    carts: "carts-stand",
    helps: "helps-stand",
    leans: "leans-stand",
    sways: "sways-stand",
  },
  NONE: readonly Near[] = [],
  /** What a horse has in common with its rider: all but where the movements begin. */ SHARED = [
    1, 2, 3, 5, 6, 7,
  ] as const,
  /** Strides a second: a horse that goes faster than that takes longer ones. */ CADENCE = 2.7;
const outside = (): Air => {
    const { hour, month } = town.get(),
      { snow, rain } = skies();
    return { hour, chill: chillOf(month, snow), rain, past: past() };
  },
  inside = (): Air => ({ hour: town.get().hour, chill: 0, rain: 0, inside: true, past: past() });
/** How high the palms are on the bars of the walker. */
const HANDLES = 0.9;
/** A horse and its rider are modelled along the x axis, people along the other one. */
const ALONG = Math.PI / 2;
export const folk = async (
  scene: THREE.Scene,
  world: World,
  own?: number[][],
  dense = 1,
  air: () => Air = own ? inside : outside,
) => {
  const roofed = air === inside,
    [draw, raw] = await Promise.all([company(scene, roofed), own ?? walks()]),
    road = own ? null : roadway((await drives()).ways);
  const ways: Way[] = [],
    meets = new Map<number, number[]>(),
    near = new Map<string, Set<number>>(),
    chance = lots(Math.floor(Math.random() * 1e9) + 7);
  for (const [kind, a, b, busy, ...xy] of raw) {
    const n = xy.length / 2,
      far = new Float32Array(n),
      me2 = ways.length;
    for (let k = 1; k < n; k += 1)
      far[k] = far[k - 1] + Math.hypot(xy[k * 2] - xy[k * 2 - 2], xy[k * 2 + 1] - xy[k * 2 - 1]);
    for (const e of [a, b]) meets.set(e, [...(meets.get(e) ?? []), me2]);
    for (let s = 0; s <= far[n - 1] + 12; s += 24) {
      const k = Math.min(n - 1, far.findIndex((f) => f >= s) < 0 ? n - 1 : far.findIndex((f) => f >= s)),
        cell = `${Math.floor(xy[k * 2] / GRID)},${Math.floor(xy[k * 2 + 1] / GRID)}`;
      near.set(cell, (near.get(cell) ?? new Set()).add(me2));
    }
    ways.push({
      kind,
      ends: [a, b],
      at: new Float32Array(xy),
      far,
      long: far[n - 1],
      crowd: Math.min(7, 0.25 + busy * 0.16) * dense,
    });
  }
  const spot = (
    w: Way,
    s: number,
    to: [x: number, y: number, dx: number, dy: number] = [0, 0, 0, 0],
  ): [x: number, y: number, dx: number, dy: number] => {
    let k = 1;
    while (k < w.far.length - 1 && w.far[k] < s) k += 1;
    const ax = w.at[k * 2 - 2],
      ay = w.at[k * 2 - 1],
      l = w.far[k] - w.far[k - 1] || 1,
      dx = (w.at[k * 2] - ax) / l,
      dy = (w.at[k * 2 + 1] - ay) / l,
      t = Math.max(0, Math.min(l, s - w.far[k - 1]));
    to[0] = ax + dx * t;
    to[1] = ay + dy * t;
    to[2] = dx;
    to[3] = dy;
    return to;
  };
  const high = grades(world, ways, meets, (k, s) => spot(ways[k], s));
  const clear = (w: Way) => {
    if (w.kind === 3 && !me.dream) return false;
    if (w.open !== undefined) return w.open;
    let bad = 0,
      n = 0;
    for (let s = 0; s <= w.long; s += 2) {
      const [x, y] = spot(w, s);
      if (world.height(x, y) === null || (world.at && !world.at(x, y))) return false;
      if (!dry(world, x, y)) return (w.open = false);
      n += 1;
      if (world.solid(x, y)) bad += 1;
    }
    const z = high.all(ways.indexOf(w));
    if (!z) return false;
    if (world.shut)
      for (let s = 0; s < z.length; s += 1) {
        const [x, y] = spot(w, Math.min(s, w.long));
        if (world.shut(x, y, z[s])) return (w.open = false);
      }
    return (w.open = bad / n < 0.15);
  };
  const { all } = draw;
  if (layers().people) await draw.first();
  let rule: Rule | null = null,
    street: Rule | null = null,
    lays = (_: Person, order: Order | null): Order | null => order,
    frame = 0;
  /** A movement that somebody's model does not have: they stand, and the street goes on. */
  const missing = new Set<string>(),
    untaught = (name: string, acts: Record<string, number[]>): number[] => {
      if (!missing.has(name)) {
        missing.add(name);
        console.warn("nobody taught this model to", name);
      }
      return acts.stand;
    };
  const people: Person[] = [],
    act = (kind: number, name: string, pace = 0): number[] => {
      const [first, count, fps, speed] = all[kind].acts[name] ?? untaught(name, all[kind].acts);
      return [first, count, speed ? (fps * pace) / speed : fps * (0.9 + chance() * 0.2), chance() * count];
    };
  const parts = new WeakMap<Person, Part>();
  const enter = (
    does: Member,
    habit: string,
    pace: number,
    rain: number,
    kind: number,
    rest: Omit<Person, "kind" | "act" | "own" | "size" | "pace">,
    lead?: Person,
  ): Person => {
    const shown = doing(does, does.carry, rain).act,
      one: Person = {
        ...rest,
        kind,
        size: does.size,
        pace,
        act: act(kind, shown, pace / does.size),
        own: Math.floor(chance() * 4096),
      };
    people.push(one);
    parts.set(one, {
      habit,
      does,
      shown,
      lead,
      rolled: 0,
      look: 0,
      kid: false,
      nerves: { scare: null, calm: {} },
      plays: shown,
      gait: gait(),
      lag: 0,
      here: frame,
    });
    return one;
  };
  const beat = (a: readonly number[]): number => {
    const f = uni.uT.value * a[2] + a[3];
    return ((f % a[1]) + a[1]) % a[1];
  };
  /** Another movement: it takes over from the one before it within a quarter of a second. */
  const shift = (p: Person, [first, count, fps, phase]: readonly number[]): void => {
    const had = p.act,
      kept = had[7] === 1;
    p.act =
      had[0] === first
        ? [first, count, fps, phase, had[4] ?? 0, had[5] ?? 1, had[6] ?? 0, had[7] ?? 0]
        : [first, count, fps, phase, kept ? had[4] : had[0], kept ? had[5] : had[1], kept ? had[6] : beat(had), 1];
  };
  /** Horse and rider together: the gait fits how fast the horse goes, and turning on the spot it steps. */
  const rides = (p: Person, part: Part, v: number): void => {
    const h = (part.hoofs ??= { now: "stand", was: "stand", turns: 0 }),
      { acts } = all[p.kind],
      goes = Math.max(v, Math.min(1.2, Math.abs(h.turns) * 0.9)),
      now = (p.act[7] ?? 0) > 0 ? h.now : treads(h.now, goes),
      row = acts[`horse-${now}`],
      old = acts[`horse-${h.now}`],
      fps = row[3] ? Math.min(CADENCE * row[1], (row[2] * goes) / p.size / row[3]) : row[2],
      t = uni.uT.value;
    if (part.plays !== "horse") {
      part.plays = "horse";
      h.now = h.was = "stand";
      h.turns = 0;
      const [first, count, rate] = acts["horse-stand"];
      p.act = [first, count, rate, chance() * count, 0, 1, 0, 0];
      return;
    }
    if (now !== h.now) {
      const f = (beat(p.act) / old[1]) * row[1] - t * fps;
      h.was = h.now;
      h.now = now;
      shift(p, [row[0], row[1], fps, ((f % row[1]) + row[1]) % row[1]]);
    } else if (Math.abs(p.act[2] - fps) > 0.01 * Math.abs(fps)) {
      const f = beat(p.act) - t * fps;
      p.act[2] = fps;
      p.act[3] = ((f % row[1]) + row[1]) % row[1];
    }
  };
  /** The legs go as fast as the body has really moved, and stand where it stands. */
  const legs = (p: Person, part: Part, v: number): void => {
    const { acts } = all[p.kind],
      name = acts[part.plays] ? part.plays : part.shown,
      row = acts[name];
    if (!row?.[3]) return;
    if (v < (p.act[0] === row[0] && p.act[2] ? ENDS : STARTS)) {
      const rest = name === "pram" ? null : acts[STILL[name] ?? "stand"];
      if (!rest) {
        if (p.act[2]) {
          p.act[3] = beat(p.act);
          p.act[2] = 0;
        }
      } else if (p.act[0] !== rest[0]) shift(p, [rest[0], rest[1], rest[2], p.own % rest[1]]);
      return;
    }
    const slow = name === "jog" && v < RUNS ? acts.walk : row,
      fps = (slow[2] * v) / p.size / slow[3];
    if (p.act[0] !== slow[0]) shift(p, [slow[0], slow[1], fps, chance() * slow[1]]);
    else if (Math.abs(p.act[2] - fps) > 0.01 * Math.abs(fps)) {
      const f = beat(p.act) - uni.uT.value * fps;
      p.act[2] = fps;
      p.act[3] = ((f % slow[1]) + slow[1]) % slow[1];
    }
  };
  const stroll = (p: Person, rain: number): void => {
    const part = parts.get(p);
    p.pace = 1.15 * p.size;
    if (part) {
      part.does = {
        ...part.does,
        act: Object.keys(STILL).find((k) => STILL[k] === part.does.act && !backwards(k)) ?? "walk",
      };
      part.shown = part.plays = doing(part.does, part.does.carry, rain).act;
    }
    shift(p, act(p.kind, part?.shown ?? "walk", 1.15));
  };
  /** Now and then a passer-by is somebody in a sari, a kurta or a turban, whom nobody near has seen already. */
  const everyday = (m: Member, taken: ReadonlySet<number>): number | null => {
    if (roofed || past() || !passes(m) || world.variety?.() === false || chance() >= attire.share) return null;
    const ids = dress.of(air().chill);
    if (!ids) return null;
    const free = ids.map((id) => all.findIndex((k) => k.id === id)).filter((k) => k >= 0 && !taken.has(k));
    return free[Math.floor(chance() * free.length)] ?? null;
  };
  let varietyAt = 0;
  const cast = (members: Member[], x: number, y: number): number[] | null => {
    const taken = new Set<number>(),
      ids = all.slice(0, draw.born).map((k) => k.id);
    for (const p of people) if (Math.hypot(p.x - x, p.y - y) < 22) taken.add(p.kind);
    const mine = new Set<number>(),
      kinds: number[] = [];
    for (const m of members) {
      const at = chance();
      let kind: number;
      if (m.as === "suit") {
        const smart = (wardrobe.of(air().chill) ?? [])
          .map((id) => all.findIndex((k) => k.id === id))
          .filter(draw.there);
        if (!smart.length) return null;
        kind = freeOf(smart, taken, at, mine);
      } else {
        const wanted = everyday(m, taken) ?? kindFor(m.as, ids, draw.grown, taken, at, mine);
        const ready = kindFor(m.as, ids, draw.grown, taken, at, mine, draw.there);
        if (ready < 0 || ((world.variety?.() ?? true) && performance.now() >= varietyAt)) {
          if (draw.ask(wanted)) varietyAt = performance.now() + limits.newBodyMs;
        }
        kind = draw.there(wanted) ? wanted : ready;
        if (kind < 0) return null;
      }
      taken.add(kind);
      mine.add(kind);
      kinds.push(kind);
    }
    return kinds;
  };
  let most = 1,
    total = 0,
    looked = [1e9, 1e9];
  const middle = (w: Way): [x: number, y: number] => {
    const k = Math.floor(w.at.length / 4) * 2;
    return [w.at[k], w.at[k + 1]];
  };
  const busy = (w: Way): number => {
    if (roofed) return flow("people");
    const [x, y] = middle(w);
    return thronged(x, y) ? 0 : throng(x, y);
  };
  let share = 0,
    when = "";
  const count = () => {
    if (Math.hypot(looked[0] - me.x, looked[1] - me.y) < 25 && when === tick()) return;
    looked = [me.x, me.y];
    when = tick();
    const here = new Set<number>(),
      g = Math.ceil(REACH / GRID),
      i = Math.floor(me.x / GRID),
      j = Math.floor(me.y / GRID);
    for (let a = i - g; a <= i + g; a += 1)
      for (let b = j - g; b <= j + g; b += 1) for (const k of near.get(`${a},${b}`) ?? []) here.add(k);
    most = 1e-3;
    total = 0;
    let now = 0;
    for (const k of here) {
      const w = ways[k];
      if (w.kind === 2 || (w.kind === 3 && !me.dream)) continue;
      w.now = busy(w);
      const all = (Math.min(w.long, REACH) * w.crowd) / 100;
      most = Math.max(most, w.crowd * w.now);
      total += all;
      now += all * w.now;
    }
    share = total ? Math.max(now / total, roofed || thronged(me.x, me.y) ? 0 : throng(me.x, me.y)) : 0;
  };
  const find = (close: boolean): Way | null => {
    for (let k = 0; k < 24; k += 1) {
      const a = chance() * Math.PI * 2,
        r = close ? 6 + chance() * REACH * 0.9 : REACH * (0.6 + chance() * 0.38),
        here = near.get(
          `${Math.floor((me.x + Math.cos(a) * r) / GRID)},${Math.floor((me.y + Math.sin(a) * r) / GRID)}`,
        );
      if (!here?.size) continue;
      const w = ways[[...here][Math.floor(chance() * here.size)]];
      if (w.long > 1 && w.kind !== 2 && chance() < ((w.crowd * (w.now ?? 0)) / most) ** 2 && clear(w)) return w;
    }
    return null;
  };
  /** How far from the middle of a way somebody walks: close to it on a stair that winds, for its railings are near. */
  const margin = (w: Way): number => {
    const [x, y] = spot(w, w.long / 2);
    return w.kind === 3 ? 3.2 : w.kind === 1 ? 2 : (world.on?.(x, y, Infinity) ?? null) !== null ? 0.2 : 0.55;
  };
  const aside = (w: Way, s: number, forth: boolean, wide: number): number => {
    const way = ways.indexOf(w);
    let side = 0;
    for (let tries = 0; tries < 6; tries += 1) {
      side = (tries < 3 ? 0.15 + chance() * 0.85 : -0.15 - chance() * 0.85) * wide;
      const sign = forth ? 1 : -1,
        ok = [0, 6, 14].every((d) => {
          const [x, y, dx, dy] = spot(w, forth ? s + d : w.long - s - d);
          const ex = x + dy * sign * side,
            ey = y - dx * sign * side;
          return (
            !world.track?.(ex, ey, 0.25) && may(world, ex, ey, high.at(way, forth ? s + d : w.long - s - d) ?? NaN)
          );
        });
      if (ok) return side;
    }
    return 0;
  };
  const planted = (x: number, y: number): boolean => {
    for (const q of world.posts?.(x, y) ?? NONE) if (Math.hypot(q.x - x, q.y - y) < q.r + 0.35) return true;
    return false;
  };
  const about = (p: Person): Iterable<Near> => {
    if (!p.about || (frame + p.own) % EACH === 0) p.about = world.posts?.(p.x, p.y) ?? NONE;
    return p.about;
  };
  const pushed = (p: Person): boolean => {
    for (const q of about(p)) if (q.moving && Math.hypot(q.x - p.x, q.y - p.y) < q.r + 1.1) return true;
    return false;
  };
  const open = (x: number, y: number): boolean =>
    !world.solid(x, y) && (self ? may(world, x, y, self.z, self) : dry(world, x, y));
  /** A few people who stand and talk around one spot; `way` and `s` say where they walk on when somebody needs the room. */
  const lessons = new Map<string, boolean>(),
    wardrobe = suits(draw.hire),
    dress = suits(draw.hire, attired),
    wears = new Set([0, 1].flatMap(attired).map((d) => `${d.body}-${d.model}`));
  /** How many lessons are on their way. Until they are here not every place is given away, or whoever needs them never finds one where few people are. */
  let learning = 0,
    dressing = false;
  /** Whether somebody of this party would do what not everybody has learnt yet. Then it is learnt, and they come another time. */
  const lacks = (members: readonly Member[]): boolean => {
    let any = false;
    for (const { act } of members) {
      const lesson = LEARNT[act];
      if (!lesson || lessons.get(lesson)) continue;
      any = true;
      if (!lessons.has(lesson)) {
        lessons.set(lesson, false);
        learning += 1;
        draw
          .learn(lesson)
          .finally(() => {
            learning -= 1;
          })
          .then(
            () => lessons.set(lesson, true),
            (e: unknown) => {
              lessons.delete(lesson);
              console.warn(`no ${lesson}`, String(e));
            },
          );
      }
    }
    const bare = members.some((m) => m.as === "suit") && !wardrobe.of(air().chill);
    dressing ||= bare;
    return any || bare;
  };
  /** Somebody in a suit or a dress of the other season, or who stands with him: they go, and others come dressed for the weather. */
  const outworn = (p: Person, chill: number): boolean => {
    const part = parts.get(p),
      late = (o: Person): boolean => {
        const { id } = all[o.kind];
        return (
          (parts.get(o)?.does.as === "suit" && !wardrobe.fits(id, chill)) ||
          (wears.has(id) && (past() || !dress.fits(id, chill)))
        );
      };
    return part !== undefined && (late(p) || (part.mate !== undefined && late(part.mate)));
  };
  /** There is one such party about him already. */
  const twice = (id: string): boolean => ONCE.has(id) && people.some((p) => parts.get(p)?.habit === id);
  const had = new Set<string>(),
    single = (): ReadonlySet<string> => {
      had.clear();
      for (const p of people) {
        const id = parts.get(p)?.habit;
        if (id && ONCE.has(id)) had.add(id);
      }
      return had;
    };
  const linger = (
    cx: number,
    cy: number,
    z: number,
    way: number,
    s: number,
    side: number,
    { id, members, apart }: Party,
    door = false,
    nook: Nook | null = null,
  ): void => {
    if (twice(id) || lacks(members)) return;
    const now = air(),
      many = members.length,
      kinds = cast(members, cx, cy),
      turn = nook ? nook.face + (members[0].act === "sleeps" ? Math.PI / 2 : 0) : chance() * 6.28,
      posed = nook !== null || members.some((m) => m.side || m.back);
    if (!kinds) return;
    let first: Person | null = null;
    if (!nook && (world.track?.(cx, cy, 1.1) || (!me.dream && road?.(cx, cy, door ? 1 : KERB)))) return;
    for (let k = 0; k < many; k += 1) {
      const a = turn + (k * 6.28) / many,
        r = apart ?? (many === 1 ? 0 : 0.42 + many * 0.09),
        [px, py] = posed
          ? beside({ x: cx, y: cy, face: turn }, members[k].side, members[k].back)
          : [cx + Math.cos(a) * r, cy + Math.sin(a) * r];
      const pz = feet(world, px, py, z) ?? z;
      if (!(nook && !k) && (world.solid(px, py) || planted(px, py) || !may(world, px, py, pz))) {
        if (posed && !first) return;
        continue;
      }
      const one = enter(members[k], id, 0, now.rain, kinds[k], {
        x: px,
        y: py,
        z: pz,
        face:
          (posed ? (members[k].back < 0 ? Math.atan2(cy - py, cx - px) : turn) : a + Math.PI) +
          (nook ? 0 : (chance() - 0.5) * 0.3),
        way,
        forth: true,
        s,
        side,
      });
      if (posed) {
        const part = parts.get(one),
          host = first && parts.get(first);
        if (part && first) part.mate = first;
        if (host) host.mate ??= one;
        first ??= one;
      }
      if (door) guests.add(one);
    }
  };
  /** The way that passes nearest to a spot, and how far along it. */
  const wayBy = (x: number, y: number): [way: number, s: number] | null => {
    let best: [number, number] | null = null,
      most = 12;
    for (const k of near.get(`${Math.floor(x / GRID)},${Math.floor(y / GRID)}`) ?? []) {
      const w = ways[k];
      if (w.kind === 2) continue;
      for (let n = 1; n < w.far.length; n += 1) {
        const ax = w.at[n * 2 - 2],
          ay = w.at[n * 2 - 1],
          l = w.far[n] - w.far[n - 1] || 1,
          ux = (w.at[n * 2] - ax) / l,
          uy = (w.at[n * 2 + 1] - ay) / l,
          t = Math.max(0, Math.min(l, (x - ax) * ux + (y - ay) * uy)),
          d = Math.hypot(ax + ux * t - x, ay + uy * t - y);
        if (d < most) {
          most = d;
          best = [k, w.far[n - 1] + t];
        }
      }
    }
    return best;
  };
  /** Those who came to stand before a door, and the share they are of all people, counted within `far` metres. */
  const guests = new WeakSet<Person>();
  const standing = (far: number): number =>
    people.reduce((n, p) => n + (guests.has(p) && Math.hypot(p.x - me.x, p.y - me.y) < far ? 1 : 0), 0) /
    Math.max(20, people.length);
  /** A place at a wall where nobody is, with free pavement before it. People do not appear there under his eyes. */
  const nookBy = (x: number, y: number, sort: Sort, close: boolean): Nook | undefined =>
    (world.nooks?.(x, y, sort === "wall" || sort === "shut" ? 45 : 90, sort) ?? [])
      .flatMap((n) => (sort === "kerb" ? (edgeOf(n, (a, b) => road?.(a, b, 0.05) ?? false) ?? []) : n))
      .find((n) => {
        const dx = n.x - me.x,
          dy = n.y - me.y,
          far = Math.hypot(dx, dy),
          front = sort === "window" || sort === "hatch" || sort === "kerb" ? -1.3 : 1.3,
          fx = n.x + Math.cos(n.face) * front,
          fy = n.y + Math.sin(n.face) * front;
        return (
          far > (close ? 5 : dx * Math.cos(me.look) + dy * Math.sin(me.look) < 0 ? 25 : 60) &&
          !world.solid(fx, fy) &&
          !planted(fx, fy) &&
          may(world, fx, fy, world.height(fx, fy) ?? 0) &&
          !people.some((p) => Math.hypot(p.x - n.x, p.y - n.y) < 2.4)
        );
      });
  const arrive = (close: boolean) => {
    const door = rule
      ? null
      : world.lure?.(chance, me.x, me.y, standing, (x, y) => {
          const dx = x - me.x,
            dy = y - me.y,
            far = Math.hypot(dx, dy);
          return far > (close ? 5 : dx * Math.cos(me.look) + dy * Math.sin(me.look) < 0 ? 25 : 60);
        });
    if (door) {
      const by = wayBy(door.x, door.y),
        z = world.height(door.x, door.y);
      if (
        by &&
        z !== null &&
        !world.solid(door.x, door.y) &&
        !planted(door.x, door.y) &&
        !people.some((p) => Math.hypot(p.x - door.x, p.y - door.y) < 1.7)
      ) {
        const kind = crew(door.x, door.y, chance),
          of = kind && DOORED.has(kind) ? kind : undefined;
        linger(door.x, door.y, z, by[0], by[1], 0, party(true, { ...air(), of, door: true }, chance), true);
        return;
      }
    }
    const w = find(close);
    if (!w) return;
    const s = chance() * w.long,
      [x, y, dx, dy] = spot(w, s),
      z = high.at(ways.indexOf(w), s),
      far = Math.hypot(x - me.x, y - me.y);
    if (
      z === null ||
      far > REACH ||
      far < 5 ||
      world.solid(x, y) ||
      planted(x, y) ||
      people.some((o) => Math.abs(o.x - x) < APART && Math.abs(o.y - y) < APART)
    )
      return;
    const now: Air = { ...air(), of: roofed ? undefined : crew(x, y, chance), had: single() },
      way = ways.indexOf(w),
      wide = margin(w);
    if (chance() < (staysOf(now.of) ?? (me.dream ? 0.34 : 0.16)) && w.long > 5) {
      const group = party(true, now, chance);
      if (group.by) {
        const nook = rule ? undefined : nookBy(x, y, group.by, close),
          deck = nook && world.height(nook.x, nook.y);
        if (nook && deck !== null && deck !== undefined) linger(nook.x, nook.y, deck, way, s, 0, group, false, nook);
        return;
      }
      const off = (chance() < 0.5 ? -1 : 1) * (wide + group.off);
      linger(x - dy * off, y + dx * off, z, way, s, -Math.sign(off) * wide, group);
      return;
    }
    const { id, pace, members } = party(false, now, chance);
    if (twice(id) || lacks(members) || (rule && members.some((m) => m.act === "shoulders" || upright(m.act)))) return;
    const kinds = cast(members, x, y);
    if (!kinds) return;
    const forth = chance() < 0.5,
      along = forth ? s : w.long - s,
      face = Math.atan2(dy, dx) + (forth ? 0 : Math.PI),
      lead = enter(members[0], id, pace, now.rain, kinds[0], {
        x,
        y,
        z,
        face,
        way,
        forth,
        s: along,
        side: aside(w, along, forth, wide),
      });
    members.slice(1).forEach((m, k) => {
      const [px, py] = beside(lead, m.side, m.back);
      const one = enter(
          m,
          id,
          pace,
          now.rain,
          kinds[k + 1],
          { x: px, y: py, z, face: backwards(m.act) ? face + Math.PI : face, way, forth, s: along, side: 0 },
          lead,
        ),
        [of, to] = [parts.get(one), parts.get(lead)];
      if (of) of.mate = lead;
      if (to) {
        if (m.act !== "high") to.mate ??= one;
        to.kid ||= m.as === "child";
      }
    });
  };
  const next = (p: Person, from?: Order["from"]) => {
    const w = ways[p.way],
      end = w.ends[p.forth ? 1 : 0],
      [, , dx, dy] = spot(w, p.forth ? w.long : 0),
      sign = p.forth ? 1 : -1;
    let best = -9,
      to = p.way,
      forth = !p.forth;
    for (const k of meets.get(end) ?? []) {
      const o = ways[k];
      if (k === p.way || o.kind === 2 || !clear(o)) continue;
      const out = o.ends[0] === end,
        [, , ex, ey] = spot(o, out ? 0 : o.long),
        way = out ? 1 : -1,
        straight = (ex * dx + ey * dy) * sign * way,
        away = from
          ? (((p.x - from.x) * ex + (p.y - from.y) * ey) * way * 2) / (Math.hypot(p.x - from.x, p.y - from.y) || 1)
          : 0,
        worth = straight + away + chance() * 1.7 - (thronged(...middle(o)) ? 4 : 0);
      if (worth > best) {
        best = worth;
        to = k;
        forth = out;
      }
    }
    p.s = Math.max(0, p.s - w.long);
    p.way = to;
    p.forth = forth;
    p.side = aside(ways[to], p.s, forth, margin(ways[to]));
  };
  let goods: Props | null = null,
    pack: Dogs | null = null;
  if (!roofed)
    dogs(scene).then(
      (d) => {
        pack = d;
      },
      (e) => {
        console.warn("no dogs", String(e));
      },
    );
  const hands = props(scene).then(
    (g) => {
      goods = g;
    },
    (e) => {
      console.warn("empty hands", String(e));
    },
  );
  if (own) await hands;
  const settle = (p: { x: number; y: number; z: number; face: number }, dt: number) => {
    const z = footfall(world, p);
    if (z !== null) p.z += (z - p.z) * Math.min(1, dt * 10);
  };
  const palm = new THREE.Vector3(),
    root = new THREE.Matrix4(),
    held = new THREE.Matrix4(),
    turn = new THREE.Quaternion(),
    tilt = new THREE.Quaternion(),
    up = new THREE.Vector3(0, 1, 0),
    down = new THREE.Vector3(0, -1, 0),
    size = new THREE.Vector3(),
    at = new THREE.Vector3(),
    hand = new THREE.Vector3(),
    collar = new THREE.Vector3(),
    ahead = new THREE.Vector3(0, 0, 1),
    tint = Object.fromEntries(Object.entries(COLOURS).map(([k, l]) => [k, l.map((c) => new THREE.Color(c))]));
  const heel = (p: Person, part: Part, dt: number) => {
    if (!pack || !part.does.dog) return;
    const still = !p.pace,
      [side, back] = still ? [-0.7, -0.55] : [-0.5, -0.95],
      [x, y] = beside(p, side, back),
      d = (part.dog ??= {
        x,
        y,
        z: p.z,
        face: p.face + (still ? chance() * 5 : 0),
        breed: Math.floor(chance() * pack.breeds.length),
        own: Math.floor(chance() * 4096),
        size: 0.85 + chance() * 0.3,
        act: still ? (chance() < 0.7 ? "sniff" : "stand") : p.pace > 1.8 ? "run" : "walk",
      }),
      { id, neck } = pack.breeds[d.breed],
      coats = tint[id];
    if (!still) {
      d.act = (part.told?.pace ?? p.pace) > 1.8 ? "run" : "walk";
      Object.assign(
        d,
        keepUp(d, p, side, back, dt, (a, b) => !world.solid(a, b) && may(world, a, b, d.z, d)),
      );
      settle(d, dt);
    }
    root.compose(at.set(d.x, d.z, -d.y), turn.setFromAxisAngle(up, d.face + Math.PI / 2), size.setScalar(d.size));
    pack.put(d.breed, root, { act: d.act, pace: p.pace, phase: d.own / 4096 }, coats[d.own % coats.length]);
    if (!goods || Math.hypot(p.x - me.x, p.y - me.y) > 45 || !draw.palm(p.kind, false, p.act, palm)) return;
    hand
      .copy(palm)
      .applyMatrix4(
        held.compose(at.set(p.x, p.z, -p.y), turn.setFromAxisAngle(up, p.face + Math.PI / 2), size.setScalar(p.size)),
      );
    collar.fromArray(neck[d.act]).applyMatrix4(root).sub(hand);
    const far = collar.length();
    turn.setFromUnitVectors(ahead, collar.divideScalar(far || 1));
    goods.put("leash", held.compose(hand, turn, size.set(1, 0.12, far)), p.z, tint.leash[d.own % tint.leash.length]);
  };
  /** The sleeping bag over the legs of somebody who sits, or up to the chest of somebody who sleeps, and a cup beside it. */
  const beds = (p: Person, shown: string): void => {
    if (!goods) return;
    const lies = shown === "sleeps";
    root.compose(at.set(p.x, p.z, -p.y), turn.setFromAxisAngle(up, p.face + Math.PI / 2), size.setScalar(p.size));
    goods.put(
      "bedroll",
      held.compose(at.set(0, 0, lies ? -0.4 : 0), tilt.identity(), size.set(1, 1, lies ? 1.42 : 1)).premultiply(root),
      p.z,
      tint.bedroll[p.own % tint.bedroll.length],
    );
    if (!lies)
      goods.put(
        "cup",
        held.compose(at.set(0.42, 0.042, 0.62), tilt.identity(), size.setScalar(1)).premultiply(root),
        p.z,
        tint.cup[p.own % tint.cup.length],
      );
  };
  const carry = (p: Person, { shown, rolled, does, told }: Part) => {
    const thing =
      told?.act === "films" || (!told && shown === "films")
        ? "phone"
        : shown.startsWith("asks")
          ? "mic"
          : shown.startsWith("umbrella")
            ? HELD.includes(does.carry)
              ? does.carry
              : "umbrella"
            : shown === "bag" || shown === "pram"
              ? shown
              : isBedded(shown)
                ? "bedroll"
                : shown === "smokes"
                  ? "cigarette"
                  : shown.startsWith("carts")
                    ? "cart"
                    : shown.startsWith("rolls")
                      ? "walker"
                      : shown.startsWith("cane")
                        ? "cane"
                        : "";
    if (!goods || !thing || Math.hypot(p.x - me.x, p.y - me.y) > 90) return;
    if (thing === "bedroll") {
      beds(p, shown);
      return;
    }
    const { acts } = all[p.kind],
      leans = thing === "cane" && (p.act[0] === acts.cane[0] || p.act[0] === acts["cane-stand"][0]);
    if (thing === "cane" && !leans) return;
    if (
      !draw.palm(
        p.kind,
        true,
        thing === "pram"
          ? [p.act[0], p.act[1], 0, 0]
          : thing === "walker"
            ? [acts.rolls[0], acts.rolls[1], 0, 0]
            : thing === "cart"
              ? [acts.carts[0], acts.carts[1], 0, 0]
              : p.act,
        palm,
      )
    )
      return;
    root.compose(at.set(p.x, p.z, -p.y), turn.setFromAxisAngle(up, p.face + Math.PI / 2), size.setScalar(p.size));
    if (thing === "pram" || thing === "cart")
      held.compose(at.set(0, 0, palm.z), tilt.identity(), size.set(1 / p.size, palm.y, 1 / p.size));
    else if (thing === "walker")
      held.compose(at.set(0, 0, palm.z), tilt.identity(), size.set(1 / p.size, palm.y / HANDLES, 1 / p.size));
    else if (leans) {
      hand.fromArray(tipAt(p.act[0] === acts.cane[0] ? beat(p.act) / p.act[1] : -1)).sub(palm);
      const far = hand.length();
      held.compose(
        palm,
        tilt.setFromUnitVectors(down, hand.divideScalar(far || 1)),
        size.set(1 / p.size, far / CANE.long, 1 / p.size),
      );
    } else
      held.compose(palm, thing === "umbrella" ? tilt.setFromEuler(LEAN) : tilt.identity(), size.setScalar(1 / p.size));
    goods.put(
      thing as Prop,
      root.multiply(held),
      p.z,
      tint[thing][p.own % tint[thing].length],
      thing === "pram" ? rolled : 0,
    );
  };
  const pocket = new THREE.Matrix4(),
    hangs = (p: Person, high: number, face: number): void => {
      const row =
        goods && Math.hypot(p.x - me.x, p.y - me.y) < 110 ? goods.rowOf(all[p.kind].id, draw.coated(p.kind)) : -1;
      if (!goods || row < 0 || !draw.bone(p.kind, goods.bone, p.act, pocket)) return;
      goods.put(
        "pack",
        root
          .compose(at.set(p.x, p.z + high, -p.y), turn.setFromAxisAngle(up, face + Math.PI / 2), size.setScalar(p.size))
          .multiply(pocket),
        p.z,
        tint.pack[p.own % tint.pack.length],
        row,
      );
    };
  /** On somebody's shoulders: the child is where the chest below it is, turns with it and does nothing of its own. */
  const perches = (p: Person, part: Part, lead: Person, dt: number): void => {
    const neck = draw.neck(lead.kind),
      now = draw.bone(lead.kind, CHEST, lead.act, pocket);
    p.x = lead.x;
    p.y = lead.y;
    p.z = lead.z;
    p.face = lead.face;
    p.way = lead.way;
    p.forth = lead.forth;
    p.s = lead.s;
    part.here = frame;
    part.look += (gaze(uni.uT.value, p.own, me.lift < 3 ? sight(p, me) : null, null) - part.look) * Math.min(1, dt * 5);
    if (!neck || !now) return;
    root
      .compose(
        at.set(lead.x, lead.z, -lead.y),
        turn.setFromAxisAngle(up, lead.face + Math.PI / 2),
        size.setScalar(lead.size),
      )
      .multiply(now)
      .multiply(
        held.compose(
          at.set(neck[0] + SEAT[0], neck[1] + SEAT[1], neck[2] + SEAT[2]),
          tilt.identity(),
          size.setScalar(p.size / lead.size),
        ),
      );
    draw.set(p.kind, p.x, p.y, root, p.act, p.own, false, part.look, 0, null, false);
  };
  /** The child is put down and goes by the hand: where a game begins everybody needs his own feet. */
  const putDown = (): void => {
    for (const p of people) {
      const part = parts.get(p),
        act =
          part?.does.act === "shoulders"
            ? "lead"
            : part?.does.act === "high"
              ? "led"
              : part
                ? upright(part.does.act)
                : null;
      if (part && act) {
        part.does = {
          ...part.does,
          act,
          side: act === "led" ? -0.52 : part.does.side && Math.max(0.6, part.does.side),
        };
        part.shown = act;
        part.plays = "";
      }
    }
  };
  const hears = (p: Person, high: number, face: number, look: number): void => {
    const neck = draw.neck(p.kind),
      skull = draw.skull(p.kind);
    if (
      !goods ||
      !neck ||
      !skull ||
      draw.coated(p.kind) ||
      Math.hypot(p.x - me.x, p.y - me.y) > 60 ||
      !draw.bone(p.kind, HEAD, p.act, pocket)
    )
      return;
    const [x, y, z] = skull.size;
    hand.fromArray(neck).applyMatrix4(pocket);
    root
      .compose(at.set(p.x, p.z + high, -p.y), turn.setFromAxisAngle(up, face + Math.PI / 2), size.setScalar(p.size))
      .multiply(held.makeTranslation(hand))
      .multiply(held.makeRotationY(look))
      .multiply(held.makeTranslation(hand.negate()))
      .multiply(pocket)
      .multiply(
        held.compose(
          at.fromArray(neck).add(hand.fromArray(skull.at)),
          tilt.identity(),
          size.set(x / 0.085, y / 0.085, z / 0.1),
        ),
      );
    goods.put("headphones", root, p.z, tint.headphones[p.own % tint.headphones.length]);
  };
  const scared = (p: Person, part: Part, rush: Rush | null, flees: boolean, dt: number): boolean => {
    const { acts } = all[p.kind],
      t = uni.uT.value,
      boss = part.lead && parts.get(part.lead),
      seen = rush && alarm({ x: p.x, y: p.y, own: p.own, child: part.kid }, rush),
      fear = seen?.act && acts[seen.act] ? seen.act : undefined;
    if (seen) part.seen = { ...seen };
    else if (part.seen && (part.seen.left -= dt) < 0) part.seen = undefined;
    part.nerves = frighten(
      part.nerves,
      boss ? (boss.nerves.scare?.act === "startle" && fear === "startle" ? fear : undefined) : fear,
      part.shown,
      flees,
      t,
      (name: Fear) => acts[name][1] / acts[name][2],
    );
    const { scare } = part.nerves,
      still = !!boss && boss.nerves.scare !== null && !boss.plays.endsWith("walk"),
      plays = still && !scare ? "stand" : posture(scare, part.shown, flees || (!!boss && !still));
    if (plays !== part.plays) {
      part.plays = plays;
      if (scare && plays === scare.act) {
        const [first, count, fps] = acts[plays];
        shift(p, [first, count, fps, (((-scare.since * fps) % count) + count) % count]);
      } else if (!acts[plays][3]) shift(p, act(p.kind, plays));
    }
    if (scare?.act === "fist" && part.seen) {
      const turn = Math.atan2(part.seen.y - p.y, part.seen.x - p.x) - p.face;
      p.face += Math.max(-4 * dt, Math.min(4 * dt, Math.atan2(Math.sin(turn), Math.cos(turn))));
    }
    return scare !== null && plays === scare.act;
  };
  const strays = new Set<Dog>();
  const spare = new WeakSet<Person>();
  /** One takes the other by the arm and they walk off together, slowly. */
  const joins = (one: Person, hurt: Person): void => {
    const a = parts.get(one),
      b = parts.get(hurt);
    if (!a || !b || !all[one.kind].acts.helps || !all[hurt.kind].acts.leans) {
      limps(hurt);
      return;
    }
    for (const o of people) {
      const q = parts.get(o);
      if (q?.lead === one || q?.lead === hurt) q.lead = undefined;
    }
    a.does = { ...a.does, act: "helps", carry: "", dog: false };
    b.does = { ...b.does, act: "leans", carry: "", side: HELD_AT, back: 0, dog: false };
    a.lead = undefined;
    b.lead = one;
    a.mate = hurt;
    b.mate = one;
    a.habit = b.habit = "helped away";
    for (const [p, q] of [
      [one, a],
      [hurt, b],
    ] as const) {
      p.pace = 0.55 * p.size;
      q.shown = q.does.act;
      q.plays = "";
      q.told = undefined;
    }
    join(one);
  };
  /** Nobody came: he goes on by himself, slowly. */
  const limps = (p: Person): void => {
    stroll(p, air().rain);
    p.pace = 0.6 * p.size;
    join(p);
  };
  const child = (p: Person): boolean => p.kind >= draw.grown && p.kind < draw.born,
    spared = (p: Person): boolean =>
      spare.has(p) || parts.get(p)?.shown === "shoulders" || !!rowOf(all[p.kind].id).spared;
  const join = (p: Person): boolean => {
    let best = 1e9;
    for (const i of [-1, 0, 1])
      for (const j of [-1, 0, 1])
        for (const k of near.get(`${Math.floor(p.x / GRID) + i},${Math.floor(p.y / GRID) + j}`) ?? []) {
          const w = ways[k];
          if (w.kind === 2 || !clear(w)) continue;
          for (let s = 0; s <= w.long; s += 4) {
            const [x, y] = spot(w, s),
              far = Math.hypot(x - p.x, y - p.y);
            if (far < best && Math.abs((high.at(k, s) ?? p.z) - p.z) < 3) {
              best = far;
              p.way = k;
              p.s = p.forth ? s : w.long - s;
            }
          }
        }
    return best < 1e9;
  };
  /** Somebody who sat on a ride a moment ago and stands in the street now. */
  const alight = (id: string, at: Pick<Person, "x" | "y" | "z" | "face">, habit = "rider"): Person | null => {
    const kind = all.findIndex((k) => k.id === id);
    if (kind < 0) return null;
    const p = enter(
      { as: "adult", side: 0, back: 0, act: "walk", carry: "", size: 1, brolly: false, dog: false },
      habit,
      1.3,
      air().rain,
      kind,
      { ...at, way: 0, forth: true, s: 0, side: 0 },
    );
    if (join(p)) return p;
    people.pop();
    return null;
  };
  /** Somebody at a stop who is frightened: they leave the queue and walk like anybody else from then on. */
  const leavesQueue = (p: Person): Part | undefined => {
    const does: Member = {
      as: "adult",
      side: 0,
      back: 0,
      act: "walk",
      carry: "",
      size: p.size,
      brolly: false,
      dog: false,
    };
    p.pace = 1.3 * p.size;
    if (!join(p)) {
      p.pace = 0;
      return undefined;
    }
    waiters.delete(p);
    parts.set(p, {
      habit: "rider",
      does,
      shown: "walk",
      rolled: 0,
      look: 0,
      kid: false,
      nerves: { scare: null, calm: {} },
      plays: "",
      gait: gait(),
      lag: 0,
      here: frame,
    });
    return parts.get(p);
  };
  const back = (p: Person): void => {
    p.forth = !p.forth;
    p.s = ways[p.way].long - p.s;
    p.side = -p.side;
    for (const o of people) {
      const q = parts.get(o);
      if (q?.lead === p && q.does.act !== "led" && !isHeld(q.does.act)) q.does = { ...q.does, side: -q.does.side };
    }
  };
  const obey = (p: Person, part: Part, order: Order, rain: number): void => {
    const old = part.told,
      { act: name, since, pace = 0, from } = order,
      t = uni.uT.value,
      acts = all[p.kind].acts,
      plays =
        (name === "jog" && part.shown === "pram") || (SLOWED[part.shown] && (acts[name]?.[3] ?? 0) > 0)
          ? part.shown
          : name;
    const ill = order.ill !== undefined && old?.ill === undefined;
    if (ill || (!old && !child(p))) {
      part.lead = undefined;
      for (const o of people) {
        const q = parts.get(o);
        if (q?.lead === p && (ill || (!child(o) && !isHeld(q.does.act)))) q.lead = undefined;
      }
    }
    if ((ill && part.shown === "pram") || ((ill || order.lies) && (part.shown === "rolls" || part.shown === "carts"))) {
      part.stood = { at: { ...p, act: [...p.act] }, what: part.shown };
      if (part.shown !== "pram") part.does = { ...part.does, act: "walk" };
      part.shown = "";
    }
    if (pace && !p.pace) stroll(p, rain);
    if ((old?.to || (old?.ill !== undefined && order.ill === undefined)) && !order.to && pace) join(p);
    if (from && !order.to && !passing(part.track, t)) {
      const w = ways[p.way],
        [, , dx, dy] = spot(w, p.forth ? p.s : w.long - p.s);
      if (
        ((from.x - p.x) * dx + (from.y - p.y) * dy) * (p.forth ? 1 : -1) >
        0.3 * Math.hypot(from.x - p.x, from.y - p.y)
      )
        back(p);
    }
    if (order.mount) {
      part.told = order;
      return;
    }
    if (order.row !== undefined) {
      p.act = [order.row, 1, 0, 0, 0, 1, 0, 0];
      part.plays = "";
      part.told = order;
      return;
    }
    const [first, count, fps, speed] = acts[plays] ?? acts.stand,
      beats = speed ? (fps * pace) / p.size / speed : fps,
      strides = speed > 0 && since === undefined;
    if (part.plays !== plays || old?.since !== since) {
      if (!strides)
        shift(p, [
          first,
          count,
          beats,
          since === undefined ? chance() * count : (((-since * beats) % count) + count) % count,
        ]);
    } else if (!strides && Math.abs(p.act[2] - beats) > 1e-6) {
      const f = t * p.act[2] + p.act[3] - t * beats;
      p.act[2] = beats;
      p.act[3] = ((f % count) + count) % count;
    }
    part.plays = plays;
    part.told = order;
  };
  /** A parent who hurries off pulls the child along by the hand, and both walk fast instead of jogging apart. */
  const clasps = (p: Person, part: Part, order: Order | null): void => {
    const lead = part.lead,
      pulls = order !== null && inHand(order);
    if (lead && part.does.act === "led") {
      const back = trail(parts.get(lead)?.gait.v ?? 0, lead.pace);
      if (Math.abs(back - part.does.back) > 0.01) part.does = { ...part.does, back };
      if (pulls) part.plays = "led";
    } else if (
      pulls &&
      part.shown === "lead" &&
      people.some((o) => {
        const q = parts.get(o);
        return q?.lead === p && q.does.act === "led";
      })
    )
      part.plays = "lead";
  };
  const loose = (part: Part, from: { x: number; y: number }): void => {
    if (!part.dog) return;
    strays.add(Object.assign(part.dog, { from: { x: from.x, y: from.y } }));
    part.dog = undefined;
    part.does = { ...part.does, dog: false };
  };
  const roam = (d: Dog, dt: number): void => {
    if (!pack) return;
    const order = rule?.pet?.(d),
      pace = order ? (order.pace ?? 0) : BOLT,
      from = d.from ?? me,
      goal = order?.to ? Math.atan2(order.to[1], order.to[0]) : order ? d.face : Math.atan2(d.y - from.y, d.x - from.x);
    if (order?.gone || Math.hypot(d.x - me.x, d.y - me.y) > (order ? REACH : 70)) {
      strays.delete(d);
      return;
    }
    const open = (q: number) =>
        !world.solid(d.x + Math.cos(q), d.y + Math.sin(q)) && may(world, d.x + Math.cos(q), d.y + Math.sin(q), d.z, d),
      turned = order ? goal : [0, 0.6, -0.6, 1.3, -1.3].map((q) => goal + q).find(open);
    if (pace && turned !== undefined) {
      const off = Math.atan2(Math.sin(turned - d.face), Math.cos(turned - d.face)),
        most = 6 * dt;
      d.face += Math.max(-most, Math.min(most, off));
      const go = pace * dt * (Math.abs(off) > 1.2 ? 0.35 : 1),
        x = d.x + Math.cos(d.face) * go,
        y = d.y + Math.sin(d.face) * go;
      if (may(world, x, y, d.z, d) && (!world.solid(x, y) || world.solid(d.x, d.y))) {
        d.x = x;
        d.y = y;
      }
    }
    settle(d, dt);
    root.compose(at.set(d.x, d.z, -d.y), turn.setFromAxisAngle(up, d.face + Math.PI / 2), size.setScalar(d.size));
    pack.put(
      d.breed,
      root,
      { act: order?.act ?? "run", pace, phase: d.own / 4096, since: order?.since, back: order?.back, ill: order?.ill },
      tint[pack.breeds[d.breed].id][d.own % tint[pack.breeds[d.breed].id].length],
    );
  };
  const pets = (): Dog[] => [...people.flatMap((p) => parts.get(p)?.dog ?? []), ...strays];
  /** People may come up close to him only when a place is filled for the first time: at the start, after a jump to another place, hour or season, and when a game begins. Later they come from afar. */
  let filled = 0,
    since = uni.uT.value,
    was = { x: me.x, y: me.y, hour: town.get().hour, month: town.get().month },
    dream = me.dream,
    era = past(),
    /** The clock was turned: whoever he does not see just now belongs to the other hour. */ turned = false,
    gx = 0,
    gy = 0;
  const afresh = (): void => {
    filled = 0;
    since = uni.uT.value;
  };
  const jumped = (): boolean => {
    const { hour, month } = town.get(),
      far = Math.hypot(me.x - was.x, me.y - was.y) > 40,
      late = Math.abs(hour - was.hour);
    turned = (late > 0.5 && late < 23.5) || month !== was.month;
    was = { x: me.x, y: me.y, hour, month };
    return far || (late > 0.1 && late < 23.9) || month !== was.month;
  };
  const goalAt: [number, number, number, number] = [0, 0, 0, 0];
  /** Turns the wish (gx, gy) of someone at (a, b) from the thing away from it. */
  const push = (a: number, b: number, room: number, force: number): void => {
    const d = Math.hypot(a, b);
    if (d > 0.01 && d < room) {
      const f = ((room - d) / room) * force;
      gx += (a / d) * f - (b / d) * f * 0.5;
      gy += (b / d) * f + (a / d) * f * 0.5;
    }
  };
  const avoid = orca(),
    close: Person[] = [],
    off: number[] = [],
    him = { x: me.x, y: me.y, vx: 0, vy: 0 };
  const pal: Spot = { x: 0, y: 0, face: 0 };
  let self: Person | null = null,
    headed = 0;
  /** Whether somebody stands there whom the one who walks now does not know. */
  const taken = (x: number, y: number): boolean => {
    for (const o of people)
      if (Math.abs(o.x - x) < ELBOW && Math.abs(o.y - y) < ELBOW && o !== self) {
        const q = parts.get(o);
        if (q && !q.gait.v && q.lead !== self && Math.hypot(o.x - x, o.y - y) < ELBOW) return true;
      }
    return false;
  };
  /** Whether the one who walks now could stand there. */
  const room = (x: number, y: number): boolean => open(x, y) && !planted(x, y) && !taken(x, y),
    side = (): 0 | 1 | -1 => (self ? sideOf(self.x, self.y, headed, room) : 0);
  const leads = (way: number): boolean => {
    if (!self) return true;
    for (const d of [0.6, 1.2, 1.8]) {
      const x = self.x + Math.cos(way) * d,
        y = self.y + Math.sin(way) * d;
      if (!open(x, y) || taken(x, y)) return false;
      for (const q of about(self)) if (Math.hypot(q.x - x, q.y - y) < q.r + 0.3) return false;
    }
    return true;
  };
  /** How fast he may go among the others who wants to go `way` at `pace`: past people, past him, and never into what stands there. */
  const among = (
    p: Person,
    part: Part,
    way: number,
    pace: number,
    /** How much room he gets, 0 when he is not in the way. */ his: number,
    walls: boolean,
  ): { x: number; y: number } => {
    avoid.begin(p.x, p.y, part.gait.vx, part.gait.vy);
    if (walls)
      for (const q of about(p))
        if (Math.hypot(q.x - p.x, q.y - p.y) < q.r + 2.6)
          avoid.near(q.x, q.y, q.vx ?? 0, q.vy ?? 0, q.r + SKIN, 1, 1, true);
    if (his) avoid.near(him.x, him.y, him.vx, him.vy, his, 1, 1.2);
    close.length = off.length = 0;
    for (const o of people) {
      const dx = o.x - p.x,
        dy = o.y - p.y;
      if (
        o === p ||
        dx > SIGHT ||
        dx < -SIGHT ||
        dy > SIGHT ||
        dy < -SIGHT ||
        Math.abs(o.z - p.z) > 2 ||
        part.told?.by === o ||
        parts.get(o)?.lead === p
      )
        continue;
      const far = dx * dx + dy * dy;
      let k = close.length < CLOSEST ? close.length : far < off[CLOSEST - 1] ? CLOSEST - 1 : -1;
      if (k < 0) continue;
      for (; k > 0 && off[k - 1] > far; k -= 1) {
        off[k] = off[k - 1];
        close[k] = close[k - 1];
      }
      off[k] = far;
      close[k] = o;
    }
    for (const o of close) {
      const other = parts.get(o),
        g = other?.gait,
        moves = !!g && (g.v > 0 || g.waits),
        lies = other?.told?.lies === true || isLow(other?.shown ?? "");
      avoid.near(
        o.x,
        o.y,
        g?.vx ?? 0,
        g?.vy ?? 0,
        lies ? berth({ walks: false, lies }, false) * 0.8 : moves || part.lead === o ? PASS : ROUND,
        moves && part.lead !== o ? 0.5 : 1,
        SOON,
      );
    }
    return avoid.solve(Math.cos(way) * pace, Math.sin(way) * pace, pace * 1.15);
  };
  /** Nobody walks into what stands there; whoever is in it already gets out. */
  const enters = (p: Person, x: number, y: number): boolean => {
    for (const q of about(p)) {
      const far = Math.hypot(q.x - x, q.y - y);
      if (far < q.r + 0.12 && far < Math.hypot(q.x - p.x, q.y - p.y)) return true;
    }
    return false;
  };
  /** Beside the one he belongs to: he walks like anybody else, only towards a place that moves, and stands when the other stands. */
  const follows = (p: Person, part: Part, lead: Person, dt: number): void => {
    const first = parts.get(lead);
    if (first)
      first.lag = Math.max(first.lag, lagOf(Math.hypot(lead.x - p.x, lead.y - p.y), part.does.side, part.does.back));
    if (p.shy) {
      const g = part.gait,
        [ax, ay] = yields(p, p.shy),
        way = Math.atan2(ay, ax);
      self = p;
      const free = among(p, part, way, HEEDS, me.lift < 3 ? HIM : 0, true);
      p.face = paces(g, p.face, way, HEEDS, free.x, free.y, uni.uT.value, dt, 1.2, true);
      moves(p, g, g.v, dt, true, true);
      return;
    }
    const g = part.gait,
      t = uni.uT.value,
      v = first?.gait.v ?? 0,
      { side: hand, back } = part.does,
      k = (part.keeps ??= keeps());
    self = p;
    pal.x = lead.x;
    pal.y = lead.y;
    pal.face = heads(k, lead.face, v, back, dt);
    const over = hand * k.over,
      [wx, wy] = beside(pal, over, back),
      [tx, ty] = tucks(k, room(wx, wy) && !world.track?.(wx, wy, 0.25), t, dt)
        ? beside(pal, ...narrower(over, back))
        : [wx, wy],
      { way: wish, pace } = keepsPace(
        k,
        tx - p.x,
        ty - p.y,
        v,
        Math.max(lead.pace || 1.1, part.asks?.ahead === false ? HURRY : 0),
        t,
        dt,
      );
    headed = wish;
    if (pace > ENDS) gives(g, t, p.own, side);
    else g.round = 0;
    const way = g.round ? skirts(g, wish, dt, leads) : wish,
      free = pace > ENDS ? among(p, part, way, pace, me.lift < 3 ? HIM : 0, true) : NOWAY;
    p.face = paces(g, p.face, way, pace, free.x, free.y, t, dt, Math.min(CATCHES, Math.max(1, pace / 1.5)));
    moves(p, g, g.v, dt, true, true);
  };
  /** Before the one he asks: his feet go his way and he faces him. */
  const reports = (p: Person, part: Part, lead: Person, dt: number): void => {
    const s = (part.asks ??= { ahead: true, goes: wrap(p.face + Math.PI) }),
      { face } = p;
    p.face = s.goes;
    follows(p, part, lead, dt);
    s.goes = p.face;
    const way = part.keeps?.course ?? lead.face;
    p.face = facesHim(
      s,
      face,
      (p.x - lead.x) * Math.cos(way) + (p.y - lead.y) * Math.sin(way),
      Math.atan2(lead.y - p.y, lead.x - p.x),
      dt,
    );
    const shown = retreats(s, p.face) ? part.does.act : "umbrella";
    if (shown !== part.shown) {
      part.shown = shown;
      part.plays = "";
    }
  };
  /** For a horse: nothing solid there and nothing that stands in the street. */
  const clearOf = (x: number, y: number): boolean => {
    if (!open(x, y)) return false;
    if (self) for (const q of about(self)) if (Math.hypot(q.x - x, q.y - y) < q.r + 0.1) return false;
    return true;
  };
  /** One step the way he faces, unless water or something that stands there is in it. */
  const moves = (p: Person, g: Gait, v: number, dt: number, walls: boolean, passes: boolean): void => {
    if (!v) return;
    const x = p.x + Math.cos(p.face) * v * dt,
      y = p.y + Math.sin(p.face) * v * dt;
    if (
      may(world, x, y, p.z, p) &&
      !(walls && enters(p, x, y)) &&
      (passes || !world.solid(x, y) || world.solid(p.x, p.y))
    ) {
      p.x = x;
      p.y = y;
    } else {
      p.side *= 0.5;
      if (parts.get(p)?.told) g.v = 0;
      else bumps(g, uni.uT.value);
    }
    settle(p, dt);
  };
  const unseen = (p: Person, far: number): boolean =>
    far > 110 || (p.x - me.x) * Math.cos(me.look) + (p.y - me.y) * Math.sin(me.look) < 0.2 * far;
  const step = (dt: number) => {
    count();
    if (dream !== me.dream) {
      dream = me.dream;
      afresh();
      looked = [1e9, 1e9];
    }
    if (era !== past()) {
      era = past();
      for (const w of ways) w.open = undefined;
      high.forget();
      afresh();
      if (era)
        for (let k = people.length - 1; k >= 0; k -= 1) {
          const part = parts.get(people[k]);
          if (part?.does.act === "jog") people.splice(k, 1);
          else if (part) {
            part.does = dated(part.does);
            part.shown = doing(part.does, part.does.carry, air().rain).act;
            part.plays = "";
          }
        }
    }
    turned = false;
    if (jumped()) afresh();
    const usual = Math.round(
        Math.min((me.dream ? 210 : 130) * Math.min(1, share), total * (me.dream ? 1.8 : 1) * share) * quality().people,
      ),
      want = me.lift > 90 || !layers().people ? 0 : Math.max(usual, rule?.least ?? 0);
    const { rain, chill } = air();
    if (dressing && wardrobe.of(chill)) dressing = false;
    let left = people.length;
    const gone = new Set<Person>();
    for (let k = people.length - 1; k >= 0; k -= 1) {
      const p = people[k],
        far = Math.hypot(p.x - me.x, p.y - me.y),
        told = parts.get(p)?.told;
      if (told?.gone && (told.into || far > 6)) {
        gone.add(p);
        left -= 1;
        continue;
      }
      if (told?.keep && far < (typeof told.keep === "number" ? told.keep : REACH * 1.12)) continue;
      if (
        !parts.get(p)?.lead &&
        (outworn(p, chill) ||
          (turned && !told && !rule && (far > 60 || (far > 12 && unseen(p, far)))) ||
          far > REACH * 1.12 ||
          (far > 115 && guests.has(p) && !rule) ||
          (left > want * 1.15 && (!want || (far > 45 && unseen(p, far)))) ||
          (!me.dream && ways[p.way].kind === 3))
      ) {
        gone.add(p);
        left -= 1;
      }
    }
    if (gone.size)
      for (let k = people.length - 1; k >= 0; k -= 1) {
        const p = people[k],
          lead = parts.get(p)?.lead;
        if (gone.has(p) || (lead && gone.has(lead))) people.splice(k, 1);
      }
    for (let k = 0; k < 6 && !street?.shut?.() && people.length < (learning || dressing ? want * 0.6 : want); k += 1)
      arrive(filled < want * 1.5 && (rule !== null || uni.uT.value - since < FIRST));
    if (filled < want * 1.5) filled += 6;
    frame += 1;
    draw.begin();
    for (const b of herd) {
      const open = (x: number, y: number): boolean => !world.solid(x, y) && may(world, x, y, b.z, b),
        runs = bolt(b, uni.uT.value, dt, open),
        walks = !runs && grazes(b, uni.uT.value, dt, open, chance),
        { acts } = all[b.kind],
        [first, count, beats, pace] = acts[runs ? "gallop" : walks ? "walk" : "stand"],
        z = runs || walks ? world.height(b.x, b.y) : null;
      if (z !== null) b.z = z;
      draw.put(b.kind, b.x, b.y, b.z, b.face - ALONG, 1, [first, count, walks ? (beats * AMBLES) / pace : beats, 0]);
    }
    goods?.begin();
    pack?.begin();
    const rush = world.rush?.() ?? null;
    rule?.begin(people, dt);
    if (frame % 60 === 0) aftermath.step(people);
    if (rule) aftermath.clear();
    const whole = dt;
    const going = dt > 0 ? Math.min(1, 8 / Math.max(8, Math.hypot(me.x - him.x, me.y - him.y) / dt)) / dt : 0;
    him.vx = (me.x - him.x) * going;
    him.vy = (me.y - him.y) * going;
    him.x = me.x;
    him.y = me.y;
    for (const p of people) {
      p.drawn = undefined;
      if ((p.act[7] ?? 0) > 0) p.act[7] = Math.max(0, p.act[7] - whole * FADES);
      if (p.shy && (p.shy.left -= whole) < 0) p.shy = undefined;
      const wasX = p.x,
        wasY = p.y,
        part =
          parts.get(p) ??
          (waiters.has(p) &&
          (rule?.of(p) ??
            street?.of(p) ??
            runaway.of(p) ??
            witness.of(p, { child: child(p), spared: spared(p), minds: false, lead: null }))
            ? leavesQueue(p)
            : undefined);
      if (
        part &&
        !rule &&
        !thinks(
          Math.hypot(p.x - me.x, p.y - me.y),
          frame,
          (part.lead ?? p).own,
          part.told !== undefined || part.asks !== undefined || part.does.act === "high" || part.dog !== undefined,
        )
      ) {
        part.owes = (part.owes ?? 0) + whole;
        carry(p, part);
        p.drawn = draw.put(
          p.kind,
          p.x,
          p.y,
          p.z,
          p.face,
          p.size,
          p.act,
          p.own,
          part.look,
          undefined,
          part.does.as === "old",
        );
        if (part.does.pack) hangs(p, 0, p.face);
        continue;
      }
      const dt = whole + (part?.owes ?? 0);
      if (part) part.owes = 0;
      if (part?.does.act === "high") {
        if (part.lead) {
          perches(p, part, part.lead, dt);
          continue;
        }
        part.does = { ...part.does, act: "led" };
        part.shown = "led";
        part.plays = "";
      }
      if (part && !part.lead && (backwards(part.does.act) || isHeld(part.does.act))) {
        part.does = { ...part.does, act: "walk" };
        part.asks = undefined;
        part.shown = doing(part.does, part.does.carry, rain).act;
        if (!part.told) part.plays = "";
      }
      const told = part
          ? (rule?.of(p) ??
            (rule ? null : aftermath.of(p)) ??
            street?.of(p) ??
            runaway.of(p) ??
            witness.of(p, {
              child: child(p),
              spared: spared(p),
              minds: part.kid || part.shown === "pram",
              lead: part.lead && child(p) ? (parts.get(part.lead)?.told ?? null) : null,
            }))
          : null,
        order = lays(
          p,
          part ? heeds(part.shown === "shoulders" ? "shoulders" : part.does.act, part.lead !== undefined, told) : told,
        ),
        low = part !== undefined && isLow(part.does.act),
        tied = part !== undefined && (part.does.act === "led" || isHeld(part.does.act));
      if (part && !order && !p.pace && !part.lead && (frame + p.own) % 40 === 0 && over(part.habit, town.get().hour)) {
        part.habit = "going home";
        part.mate = undefined;
        stroll(p, rain);
      }
      if (part && order) obey(p, part, order, rain);
      else if (part?.told) {
        part.told = undefined;
        part.plays = "";
      }
      if (part) clasps(p, part, order);
      const lead = part?.lead,
        flee = !order && rush && !lead && dodge(p.x, p.y, rush);
      if (!order && !p.pace && !lead && !low && (flee || p.shy || (!world.track?.(p.x, p.y, 0) && pushed(p))))
        stroll(p, rain);
      if (
        part &&
        !order &&
        !part.asks &&
        chance() < dt * LONG &&
        part.shown !== doing(part.does, part.does.carry, rain).act
      ) {
        part.shown = doing(part.does, part.does.carry, rain).act;
        part.plays = "";
      }
      const holds = order
        ? !order.pace
        : part &&
            part.shown !== "shoulders" &&
            !backwards(part.does.act) &&
            !low &&
            !isHeld(part.does.act) &&
            part.does.act !== "helps"
          ? scared(p, part, rush, !!flee, dt)
          : false;
      if (part) part.here = frame;
      if (lead) {
        p.way = lead.way;
        p.forth = lead.forth;
        p.s = lead.s;
      }
      if (part && lead && !tied) {
        if (backwards(part.does.act)) reports(p, part, lead, dt);
        else follows(p, part, lead, dt);
      } else if (part && lead) {
        const k = (part.keeps ??= keeps()),
          [a, b] = beside(lead, part.does.side, part.does.back);
        tucks(
          k,
          !world.solid(a, b) && !planted(a, b) && !world.track?.(a, b, 0.25) && may(world, a, b, p.z, p),
          uni.uT.value,
          dt,
        );
        const [side, back] = isHeld(part.does.act)
            ? [part.does.side, part.does.back]
            : slides(k, part.does.side, part.does.back, dt),
          { x, y, face } = keepUp(p, lead, side, back, dt, () => true);
        p.x = x;
        p.y = y;
        p.face = face;
        settle(p, dt);
      } else if (p.pace && !holds) {
        self = p;
        let w = ways[p.way];
        gx = gy = 0;
        for (let tries = 0; tries < 12 && !order?.to; tries += 1) {
          const [x, y, dx, dy] = spot(w, p.forth ? p.s : w.long - p.s, goalAt),
            sign = p.forth ? 1 : -1;
          gx = x + dy * sign * p.side - p.x;
          gy = y - dx * sign * p.side - p.y;
          headed = Math.atan2(dy * sign, dx * sign);
          /** Far beside his way he comes back to it at a slant, and does not run back to a place that something else stands on. */
          if ((gx * dx + gy * dy) * sign > Math.max(1, 0.9 * Math.abs(gx * dy - gy * dx))) break;
          p.s += 0.35;
          if (p.s > w.long) {
            next(p, order?.from);
            w = ways[p.way];
          }
        }
        if (order?.to) [gx, gy] = order.to;
        const far = Math.hypot(gx, gy) || 1;
        gx /= far;
        gy /= far;
        const walks = part && !order?.mount && !order?.backs && order?.ill === undefined ? part : null;
        if (flee) {
          gx += flee[0];
          gy += flee[1];
        }
        if (order?.from)
          push(p.x - order.from.x, p.y - order.from.y, passing(part?.track, uni.uT.value) ? 2.5 : 7, 1.6);
        if (!walks && !order?.mount) for (const q of about(p)) push(p.x - q.x, p.y - q.y, q.r + 0.75, 2.6);
        if (!walks && !order?.mount)
          for (const o of people)
            if (o !== p && Math.abs(o.x - p.x) < WIDEST && Math.abs(o.y - p.y) < WIDEST) {
              const other = parts.get(o);
              if (other?.lead !== p)
                push(
                  p.x - o.x,
                  p.y - o.y,
                  berth(
                    { walks: o.pace > 0, lies: other?.told?.lies === true || isLow(other?.shown ?? "") },
                    order?.ill !== undefined,
                  ),
                  1.3,
                );
            }
        if (p.shy) [gx, gy] = clears(gx, gy, p, p.shy);
        const runs =
          part && order && told?.act === "jog" && !order.into
            ? (part.track = track(part.track, p.x, p.y, uni.uT.value, p.own))
            : null;
        if (runs && closed(runs, uni.uT.value) && !order?.to) back(p);
        const want = Math.atan2(gy, gx) + (runs ? veer(runs, uni.uT.value) : 0),
          goal = runs ? (headingTo(p.x, p.y, want, p.face, open) ?? want) : want,
          left = Math.atan2(Math.sin(goal - p.face), Math.cos(goal - p.face));
        if (walks) {
          const g = walks.gait,
            t = uni.uT.value,
            own = Math.min(
              SLOWED[walks.shown] ?? Infinity,
              order?.pace ?? (p.shy ? Math.max(HEEDS, p.pace) : p.pace * (flee ? 1.7 : 1)),
            ),
            pace = own * (order || p.shy ? 1 : tarries(walks.lag)),
            toHim =
              order?.to !== undefined &&
              (me.x - p.x) * gx + (me.y - p.y) * gy > 0.7 * Math.hypot(me.x - p.x, me.y - p.y);
          self = p;
          if (!order && !flee) {
            if (gives(g, t, p.own, side) === "back") {
              back(p);
              headed += Math.PI;
            }
          } else g.round = 0;
          const way = g.round ? skirts(g, headed, dt, leads) : goal,
            walls = !order?.into,
            free = pace > ENDS ? among(p, walks, way, pace, me.lift < 3 && !toHim ? HIM : 0, walls) : NOWAY;
          p.face = paces(
            g,
            p.face,
            way,
            pace,
            free.x,
            free.y,
            t,
            dt,
            !order && walks.does.act === "lead" ? LEADS : Math.max(order ? 1.5 : 1, pace / 1.5),
            order?.to !== undefined || p.shy !== undefined,
          );
          walks.lag = 0;
          moves(p, g, g.v, dt, walls, !order || order.into === true);
        } else if (part && order?.mount) {
          const g = part.gait,
            pace = order.pace ?? 0,
            was = p.face;
          self = p;
          headed = Math.atan2(gy, gx);
          if (pace > ENDS) headed = picks(p.x, p.y, headed, p.face, g.v, clearOf);
          const free = pace > ENDS ? among(p, part, headed, pace, me.lift < 3 ? HORSE : 0, true) : NOWAY,
            along = Math.hypot(free.x, free.y);
          p.face = canters(g, p.face, along > ENDS ? Math.atan2(free.y, free.x) : headed, along, dt);
          (part.hoofs ??= { now: "stand", was: "stand", turns: 0 }).turns = dt > 0 ? (p.face - was) / dt : 0;
          const to = g.v
            ? slips(
                p.x,
                p.y,
                Math.cos(p.face) * g.v * dt,
                Math.sin(p.face) * g.v * dt,
                clearOf(p.x, p.y) ? clearOf : open,
              )
            : null;
          if (to) {
            p.x = to[0];
            p.y = to[1];
            if (!to[2]) g.v *= 1 - Math.min(1, dt * 5);
          } else g.v = 0;
          settle(p, dt);
        } else {
          const nimble = (order?.from ? 7 : 2.8) * dt;
          p.face += Math.max(-nimble, Math.min(nimble, left));
          const go =
            (order?.backs ? -1 : 1) *
            (order?.pace ?? p.pace * (flee ? 1.7 : 1)) *
            dt *
            (Math.abs(left) > 1.2 ? 0.35 : 1);
          const nx = p.x + Math.cos(p.face) * go,
            ny = p.y + Math.sin(p.face) * go;
          if (may(world, nx, ny, p.z, p) && !(order && !order.into && world.solid(nx, ny) && !world.solid(p.x, p.y))) {
            p.x = nx;
            p.y = ny;
          } else p.side *= 0.5;
          settle(p, dt);
        }
      }
      if (part) {
        const g = part.gait,
          far = dt > 0 ? Math.hypot(p.x - wasX, p.y - wasY) / dt : 0;
        if (!lead && (holds || (!order && !p.pace))) halts(g);
        g.vx = dt > 0 ? (p.x - wasX) / dt : 0;
        g.vy = dt > 0 ? (p.y - wasY) / dt : 0;
        if (order?.ill !== undefined || order?.backs || tied) g.v += (far - g.v) * Math.min(1, dt * 9);
        if (order?.mount) rides(p, part, far < g.v ? far : g.v);
        else if (order?.since === undefined) legs(p, part, g.v);
      }
      if (part) {
        part.rolled += Math.hypot(p.x - wasX, p.y - wasY);
        part.look +=
          ((part.shown === "phone" || part.shown === "sleeps"
            ? 0
            : gaze(
                uni.uT.value,
                p.own,
                me.lift < 3 ? sight(p, me) : null,
                part.mate ? sight(p, part.mate) : null,
                part.seen ? sight(p, part.seen) : p.shy ? sight(p, p.shy) : null,
              )) -
            part.look) *
          Math.min(1, dt * 5);
        if (part.stood) carry(part.stood.at, { ...part, shown: part.stood.what });
        if (!order || part.shown === "pram" || isLow(part.shown) || SLOWED[part.shown] || order.act === "films")
          carry(p, part);
        if ((order && (order.ill !== undefined || !order.pace)) || (part.dog && rule?.pet?.(part.dog))) loose(part, p);
        else heel(p, part, dt);
      }
      const face = order?.mount ? p.face - ALONG : p.face;
      p.drawn = draw.put(
        p.kind,
        p.x,
        p.y,
        p.z + (order?.high ?? 0),
        face,
        p.size,
        p.act,
        p.own,
        order && !order.from ? 0 : part?.look,
        order?.ill,
        part?.does.as === "old",
      );
      if (part?.does.pack) hangs(p, order?.high ?? 0, face);
      if (part?.does.ears && !order?.ill) hears(p, order?.high ?? 0, face, order && !order.from ? 0 : part.look);
      if (order?.mount && part?.hoofs) {
        const { acts } = all[order.mount.kind],
          { now, was } = part.hoofs;
        trod[0] = acts[now][0];
        trod[4] = acts[was][0];
        for (const k of SHARED) trod[k] = p.act[k] ?? (k === 5 ? 1 : 0);
        draw.put(order.mount.kind, p.x, p.y, p.z, face, p.size, trod);
      }
    }
    for (const d of strays) roam(d, dt);
    rule?.placed?.();
    street?.placed?.();
  };
  /** Nobody is drawn until the next step; where they are is kept. */
  /** Animals nobody sits on: they stand where they were left. */
  const herd: Loose[] = [],
    trod = [0, 1, 0, 0, 0, 1, 0, 0] as Person["act"];
  const rest = (): void => {
    draw.begin();
    goods?.begin();
    pack?.begin();
  };
  return {
    step,
    rest,
    people,
    parts,
    joins,
    limps,
    dogs: pets,
    child,
    spared,
    spare,
    herd,
    nameOf: (p: Person): string => all[p.kind].id,
    /** What happens to him is no joke, see habits.json. */ quiet: (p: Person): boolean =>
      QUIET.has(parts.get(p)?.habit ?? ""),
    alight,
    learn: draw.learn,
    /** Rows for bodies that the physics moves, by person. */ lend: async (count: number): Promise<Lent<Person>> => {
      const l = await draw.lend(count);
      return {
        sort: (p) => l.sort(p.kind) as Skeleton | null,
        take: (p) => l.take(p.kind),
        give: (p, row) => {
          l.give(p.kind, row);
        },
        now: (p) => l.now(p.kind, p.act, uni.uT.value),
        write: (p, row, cells) => {
          l.write(p.kind, row, cells);
        },
      };
    },
    /** Whoever was thrown is drawn as he fell. */ lays: (
      to: (p: Person, order: Order | null) => Order | null,
    ): void => {
      lays = to;
    },
    hire: draw.hire,
    beast: draw.beast,
    rule: (to: Rule | null): void => {
      rule = to;
      if (to) putDown();
      afresh();
    },
    minds: (to: Rule): void => {
      street = to;
    },
  };
};
export type Folk = Awaited<ReturnType<typeof folk>>;
