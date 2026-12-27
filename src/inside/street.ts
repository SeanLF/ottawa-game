import * as THREE from "three";
import type { Block } from "../city/block";
import { me, uni } from "../core/core";
import { draws } from "../day/busy.ts";
import { day } from "../day/index";
import { table as hours } from "../day/shape.ts";
import { margin, next as opensNext, type Opens } from "../day/shut.ts";
import { waits } from "../day/wait";
import { pours, taps } from "../drink/rules.ts";
import { outlines } from "../houses/outline.ts";
import { standing } from "../houses/lot.ts";
import { banks } from "../seats/places.ts";
import { versionOf } from "../cities/city";
import { layers, world } from "../core/world";
import { apart } from "./blueprint";
import type { Piece } from "./furnish";
import { type Guest, placing, seatsOf } from "./guests";
import { CALM, down, gait, HASTE, slow } from "./coming";
import { house, type Seen, WARM, type World } from "./house";
import type { Inside } from "./index";
import { layout, LEVEL, planOf } from "./layout";
import { panic } from "./panic.ts";
import type { Point } from "./plan";
import places from "./places.json";
import type { Look, Portal } from "./portal";
import { before, type House, type Premise, premisesOf } from "./premises";
import table from "./premises.json";
import { type Public, visitors } from "./public";
import { ready, type Work } from "./ready";
import { glassOf, storefront, timberOf } from "./shopfront";
import { lampsAt, shell } from "./shoproom";
import { surroundings } from "./surroundings";
import { swings } from "./swing";
import { type Goods, things } from "./things";
import { greets, tillAt } from "./till";

/** Metres to a door within which its shop is built, beyond which it goes again, and within which one looks in through the glass. */
const NEAR = 32,
  FAR = 46,
  SHOWS = 15,
  MOST = 3,
  CLOSER = 5,
  REACH = 3,
  SCAN = 0.4,
  /** Metres to a door before which he waits for its room. */ STANDS = 4,
  WAKE = 2.4,
  CELL = 128,
  PATIENCE = 600,
  SKY = 2,
  SUN = 0.95,
  QUIET = 0.2,
  PEOPLE = 9973,
  /** Metres to a shut door at which it says when it opens, and for how long. */ DOOR = 2.2,
  /** From where on it would say so again. */ LEAVES = 9;
interface City {
  outdoors: THREE.Scene;
  renderer: THREE.WebGLRenderer;
  camera: THREE.PerspectiveCamera;
  view: () => Portal;
  /** The blocks with the houses of the city he is in. */ blocks: () => ReadonlyMap<string, Block>;
  height: (x: number, y: number) => number | null;
  /** The outlines of the houses that have doors of their own; null while they are not known yet, and in a city whose shops have no rooms. */ taken: () =>
    | readonly Point[][][]
    | null;
  /** Takes tables and the like out of the way to a door, and gives back what puts them there again. */ frees: (
    at: Point,
    out: Point,
  ) => () => void;
  /** The house he is in. */ now: () => Inside | null;
}
type Shop = Inside & {
  premise: Premise;
  far: () => number;
  built: () => boolean;
  all: THREE.Group;
  people: () => readonly Guest[] /** Its frame and leaves, before the wall of the house. */;
  front: THREE.Object3D;
  glass: ReturnType<typeof glassOf> /** Whether its room was in a picture already. */;
  drawn: boolean;
  sights: () => readonly Seen[];
  room: World;
  drop: () => void;
};
/** Is it open at this hour? A bar keeps the hours at which it pours, and in a city that never sleeps everything is open. */
export const opens = ({ kind }: { kind: Pick<Premise["kind"], "hours"> }): boolean => {
  const { hour, style } = world.get(),
    row = hours.rooms.find((r) => r.room === kind.hours);
  return versionOf(style)?.open === true || (kind.hours ? !row || margin(row, day(), hour) > 0 : pours(hour));
};
/** When a shop that is shut now opens next; null when not within a week. */
const opensAt = ({ kind }: Pick<Premise, "kind">): Opens | null => {
  const row = hours.rooms.find((r) => r.room === kind.hours);
  return kind.hours ? (row ? opensNext(row, day(), world.get().hour) : null) : { days: 0, hour: taps };
};
/** The shops along the streets. Nothing about one is written down: its room follows from its front and its house, and only the nearest few exist at a time. They share one scene with one set of lights and people. */
export const street = ({ outdoors, renderer, camera, view, blocks, height, taken, frees, now }: City) => {
  const scene = new THREE.Scene(),
    prep = ready(renderer, scene, () => {}),
    found = new WeakMap<Block, Premise[]>(),
    known = new WeakMap<Block, { houses: House[]; on: ReturnType<typeof standing> }>(),
    live: Shop[] = [],
    skins = new Map<THREE.Material, THREE.Material>(),
    pieces: Piece[] = [];
  const sun = new THREE.DirectionalLight(0xfff1dc, SUN),
    sky = new THREE.HemisphereLight(0xfffaf0, 0xf1e4d0, SKY),
    skin = (m: THREE.Material): THREE.Material => {
      const had = skins.get(m) ?? m.clone();
      skins.set(m, had);
      return had;
    };
  const coming = gait(),
    asked = new WeakSet<Block>();
  let begun = false,
    broken = false,
    stands: Awaited<ReturnType<typeof visitors>> | null = null,
    standers: Public | null = null,
    since = 0,
    room: World | null = null,
    told: Premise | null = null;
  sun.position.set(0.35, 1, 0.25);
  const wait = function* (all: Promise<unknown>): Work {
    let left = true;
    void all.finally(() => {
      left = false;
    });
    for (let k = 0; k < PATIENCE && left; k += 1) yield "wait";
  };
  const begin = function* (): Work {
    yield* surroundings(renderer, scene);
    renderer.compile(view().scene, view().lens);
    yield "frame";
    prep.light(sky);
    prep.light(sun);
    yield* wait(
      Promise.all([
        Promise.all(
          ["index", "winter", "court"].map((f) =>
            fetch(`/models/shop/${f}.json`).then((r) => r.json() as Promise<Piece[]>),
          ),
        ).then((l) => {
          pieces.push(...l.flat(), ...(places.kit as unknown as Piece[]));
        }),
        visitors(scene).then((v) => {
          stands = v;
        }),
      ]).catch((e) => {
        broken = true;
        console.warn("no shops along the street", String(e));
      }),
    );
    yield* prep.warm();
  };
  /** Everybody in all shops that exist: one list, because they are drawn together. */
  const gather = (): void => {
    if (!stands) return;
    const all = live.flatMap((s) => s.people()),
      work = stands(
        {
          name: "",
          half: 0,
          doors: [],
          ramps: [],
          stories: [],
          outline: [],
          look: { floor: "", floorTile: 1, ceiling: "", bulkhead: "" },
        },
        [],
        [],
        (p) => {
          standers = p;
        },
        all,
      );
    while (!work.next().done);
  };
  const make = (premise: Premise): Shop => {
    const puts = layout(premise, pieces),
      plan = planOf(premise, puts),
      [story] = plan.stories,
      [gate] = plan.doors,
      all = new THREE.Group(),
      frame = storefront(premise),
      back = frees(premise.at, gate.out);
    let built = false,
      gone = false,
      goods: Goods | null = null,
      guests: Guest[] = [];
    const far = (): number => Math.hypot(gate.at[0] - me.x, gate.at[1] - me.y),
      shown = (): boolean => built && (far() < SHOWS || now() === own);
    const {
      doors,
      within,
      base,
      room: inner,
      peeked,
      sights,
    } = house({
      outdoors,
      scene,
      renderer,
      camera,
      plan,
      view: view(),
      holds: () => now() === own,
      shown,
      leaves: swings(outdoors, all, {
        door: { leaves: "glass" },
        at: premise.at,
        facing: premise.facing,
        street: premise.street,
        tall: table.door.high,
        tint: timberOf(premise),
        sheet: gate.half,
        wake: WAKE,
      }),
    });
    const seats = seatsOf(puts),
      hoursOf = (): number => Math.max(QUIET, Math.min(1, draws(premise.kind.use, day(), world.get().hour)));
    room ??= inner;
    doors.own.add(frame);
    doors.own.visible = false;
    all.visible = false;
    scene.add(all);
    const clean = (): void => {
      scene.remove(all, base.pin.own);
      outdoors.remove(doors.own);
      for (const one of [all, doors.own])
        one.traverse((o) => {
          if (o instanceof THREE.InstancedMesh) o.dispose();
          else if (o instanceof THREE.Mesh) o.geometry.dispose();
        });
    };
    const open = function* (): Work {
      if (gone) return;
      const put = prep.into(all);
      yield* put(shell(premise));
      yield* things(
        pieces,
        plan,
        null,
        put,
        (g) => {
          goods = g;
        },
        skin,
      );
      const came = yield* placing(story, puts, plan, (premise.seed % PEOPLE) + 1),
        much = hoursOf();
      guests = came
        .map((g, k) => ({ ...g, seed: (premise.seed % PEOPLE) + k }))
        .filter((g, k) => g.always || ((k * 61) % 100) / 100 < much);
      yield* prep.warm();
      if (gone) {
        clean();
        return;
      }
      goods?.step(me.x, me.y, story.floor);
      built = true;
      gather();
      document.body.dataset.shops = `${Number(document.body.dataset.shops ?? 0) + 1}`;
    };
    const own: Shop = {
      ...base,
      plan,
      shop: premise.kind.id,
      souls: () => ({ folk: null, standers }),
      premise,
      far,
      all,
      room: inner,
      sights,
      front: doors.own,
      glass: glassOf(premise),
      drawn: false,
      built: () => built,
      people: () => (built ? guests : []),
      draw: (city) => {
        for (const s of live) s.all.visible = s === own;
        base.draw(city);
      },
      look: (z) => {
        if (!within()) doors.street.visible = false;
        return base.look(z);
      },
      posts: (x, y, z) =>
        [...(goods?.posts(x, y, z) ?? []), ...(layers().people ? (standers?.posts(x, y, z) ?? []) : [])] as ReturnType<
          Inside["posts"]
        >,
      till: (z, anywhere) =>
        within() &&
        goods &&
        standers &&
        layers().people &&
        (anywhere ? greets : tillAt)(puts, standers.here(), { x: me.x, y: me.y, z, look: me.look })
          ? story.rooms[0]
          : null,
      seen: () => guests.map((g): [number, number, number] => [g.x, g.y, g.z]),
      called: () => premise.name,
      label: () => premise.name,
      step: (dt, z, pace) => {
        if (!built) return;
        doors.step(dt, [panic.runs({ scene })], me.x, me.y, pace, true);
        if (within()) me.indoors = LEVEL;
        if (within() || peeked()) goods?.step(me.x, me.y, story.floor);
      },
      drop: () => {
        gone = true;
        back();
        if (built) clean();
        else {
          outdoors.remove(doors.own);
          scene.remove(all, base.pin.own);
        }
      },
    };
    banks.set(`shop ${premise.id}`, {
      near: () => (within() ? seats : []),
      sat: () => (within() && layers().people ? guests.filter((g) => g.act === "sit") : []),
    });
    prep.add(open());
    return own;
  };
  const drop = (s: Shop): void => {
    live.splice(live.indexOf(s), 1);
    banks.delete(`shop ${s.premise.id}`);
    s.drop();
    gather();
  };
  /** Finds the shops of a block that one can walk into, once. A block waits until all its neighbours are there, so that it has the same shops for whoever comes. */
  const read = (b: Block, others: readonly Point[][][]): void => {
    const all = blocks(),
      round = [-1, 0, 1].flatMap((p) => [-1, 0, 1].flatMap((q) => all.get(`${b.i + p},${b.j + q}`) ?? []));
    if (asked.has(b) || round.length < 9) return;
    asked.add(b);
    prep.add(reading(b, round, others));
  };
  const reading = function* (b: Block, round: readonly Block[], others: readonly Point[][][]): Work {
    for (const n of round) {
      if (known.has(n)) continue;
      const on = standing(n.whole),
        houses: House[] = [];
      for (const [k, own] of n.own.entries()) {
        const sides = outlines(n.whole, n.feet, k)
          .filter((r) => r.from === 0)
          .flatMap((r) => r.sides);
        if (sides.length) houses.push({ own, sides });
        yield "more";
      }
      known.set(n, { on, houses });
    }
    const mine = new Set(b.signs.map((s) => s[6])),
      stood = new Map(round.map((n) => [`${n.i},${n.j}`, { own: n.own, on: known.get(n)?.on }])),
      corner = (x: number, y: number) => stood.get(`${Math.floor(x / CELL)},${Math.floor(y / CELL)}`);
    const got = yield* premisesOf({
      fronts: round.flatMap((n) => n.signs),
      ground: height,
      houses: round.flatMap((n) => known.get(n)?.houses ?? []),
      shut: (x, y, but) => {
        const t = corner(x, y);
        return others.some((o) => apart(o, x, y) < 0.5) || (t?.on?.(x, y, t.own.indexOf(but)) ?? false);
      },
    });
    found.set(
      b,
      got.filter((p) => mine.has(p.name) && Math.floor(p.at[0] / CELL) === b.i && Math.floor(p.at[1] / CELL) === b.j),
    );
  };
  const away = (p: Premise): number => Math.hypot(p.at[0] - me.x, p.at[1] - me.y);
  /** Which shops exist: the nearest open ones. At most one shop is begun each time, and none for somebody who only `passes` over the street or races along it. */
  const tend = (passes: boolean): void => {
    const others = taken(),
      i = Math.floor(me.x / CELL),
      j = Math.floor(me.y / CELL),
      all = blocks(),
      near: Premise[] = [];
    if (!others) {
      for (const s of [...live]) drop(s);
      return;
    }
    for (const s of live.filter((one) => one.far() > FAR || (one.far() > SHOWS + CLOSER && !opens(one.premise))))
      drop(s);
    if (passes) return;
    let shut: Premise | null = null;
    for (let p = -1; p <= 1; p += 1)
      for (let q = -1; q <= 1; q += 1) {
        const b = all.get(`${i + p},${j + q}`),
          x = Math.max(b ? b.i * CELL - me.x : 0, b ? me.x - (b.i + 1) * CELL : 0),
          y = Math.max(b ? b.j * CELL - me.y : 0, b ? me.y - (b.j + 1) * CELL : 0);
        if (!b || Math.hypot(Math.max(0, x), Math.max(0, y)) > NEAR) continue;
        if (!found.has(b)) read(b, others);
        for (const one of found.get(b) ?? []) {
          const far = away(one);
          if (far >= NEAR) continue;
          if (opens(one)) near.push(one);
          else if (far < DOOR && (!shut || far < away(shut))) shut = one;
        }
      }
    if (told && away(told) > LEAVES) told = null;
    if (shut && shut !== told && me.lift < 1) {
      told = shut;
      const door = shut;
      waits("Closed today", opensAt(door), () => away(door) < LEAVES && me.lift < 1 && !inn());
    }
    const next = near.filter((p) => !live.some((s) => s.premise.id === p.id)).sort((a, b) => away(a) - away(b))[0];
    if (!next || prep.busy()) return;
    if (!begun) {
      begun = true;
      prep.add(begin());
      return;
    }
    if (broken || !stands) return;
    if (live.length >= MOST) {
      const last = live.reduce((a, b) => (a.far() > b.far() ? a : b));
      if (last.far() < away(next) + CLOSER || last.far() < SHOWS) return;
      drop(last);
    }
    live.push(make(next));
  };
  const inn = (): boolean => me.indoors !== null && me.indoors !== undefined;
  return {
    /** The shop at a place or just before it, and how far its room is. */
    at: (x: number, y: number): { house: Inside; far: number } | null => {
      let best: { house: Shop; far: number } | null = null;
      for (const s of live) {
        if (!s.built()) continue;
        const far = apart(s.outline, x, y);
        if (far < (best?.far ?? REACH)) best = { house: s, far };
      }
      return best;
    },
    holds: (): boolean => live.some((s) => s.holds()),
    /** Finds the doors in view, from the street or from the shop he is in. */
    look: (z: number): void => {
      for (const s of live)
        if (inn()) {
          if (!s.holds()) s.rest();
        } else s.look(z);
    },
    /** Says which fronts stand in the picture of the city that is drawn next: his own when he is in a shop, else those whose rooms `peek` gives to it, and only after the room was there once. Nothing else shows a front, so none is ever without its room. */
    fronts: (): void => {
      for (const s of live) s.front.visible = s.holds() || (!inn() && s.drawn && s.sights().length > 0);
    },
    /** The glass of the fronts that are in the picture. */
    glass: () => live.filter((s) => s.front.visible).map((s) => s.glass),
    /** The rooms behind the glass, for the picture of the city that is drawn now. */
    peek: (): Look[] => {
      const seen = live.filter((s) => (s.all.visible = s.sights().length > 0));
      if (!seen.length || !room) return [];
      for (const s of seen) s.drawn = true;
      return [{ seen: seen.flatMap((s) => s.sights()), back: WARM, world: room }];
    },
    /** Whether a place is the way before the door of a shop that is there. */
    before: (x: number, y: number): boolean => live.some((s) => s.built() && before(s.premise, x, y)),
    step: (dt: number, z: number, pace: number): void => {
      since += dt;
      const here = live.find((s) => s.holds());
      if (here && !taken()) {
        [me.x, me.y] = here.outside(here.nearest(me.x, me.y), 4);
        me.indoors = null;
      }
      const g = coming(dt, me.x, me.y, me.lift, 0);
      if (since > SCAN) {
        since = 0;
        if (!inn()) tend(!slow(g) || !down(g));
      }
      if (prep.busy()) {
        const bare = live.filter((s) => !s.built());
        prep.run(
          bare.some((s) => s.far() < STANDS) ? HASTE : CALM,
          bare.some((s) => s.far() < SHOWS),
        );
      }
      const night = uni.uNight.value;
      sky.intensity = SKY * (1 - 0.32 * night);
      sun.intensity = SUN * (1 - 0.5 * night);
      lampsAt(night);
      for (const s of live) if (!inn() || s.holds()) s.step(dt, z, pace, []);
      if (layers().people && standers && live.some((s) => s.holds() || s.sights().length))
        standers.step(dt, me.x, me.y, live.find((s) => s.holds() || s.sights().length)?.premise.street ?? z, 1);
    },
    /** The shops that exist now, for the checks. */
    live: (): readonly {
      id: string;
      at: Point;
      facing: number;
      built: boolean;
      front: boolean;
      seen: boolean;
      far: number;
    }[] =>
      live.map((s) => ({
        id: s.premise.id,
        at: s.premise.at,
        facing: s.premise.facing,
        built: s.built(),
        front: s.front.visible,
        seen: s.sights().length > 0,
        far: s.far(),
      })),
  };
};
