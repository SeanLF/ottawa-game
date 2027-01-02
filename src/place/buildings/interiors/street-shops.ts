import * as THREE from "three";
import { versionOf } from "../../../base/city-styles/city.ts";
import { me, uni } from "../../../base/core/runtime-globals.ts";
import { layers, world } from "../../../base/core/world-settings.ts";
import { pours, taps } from "../../../play/drinking/rules.ts";
import type { Block } from "../../ground/city-blocks/block.ts";
import { margin, type Opens, next as opensNext } from "../../street/daily-schedule/closing-times.ts";
import { draws } from "../../street/daily-schedule/crowd-levels.ts";
import { waits } from "../../street/daily-schedule/door-waiting.ts";
import { day } from "../../street/daily-schedule/index.ts";
import { table as hours } from "../../street/daily-schedule/schedule-schema.ts";
import { banks } from "../../street/sitting/seat-registry.ts";
import { outlines } from "../houses/footprint-sides.ts";
import { standing } from "../houses/house-lots.ts";
import { CALM, down, gait, HASTE, slow } from "./approach-prediction.ts";
import { apart } from "./blueprint.ts";
import { house, type Look, type Seen } from "./door-view.ts";
import type { Piece } from "./furnish.ts";
import { type Goods, things } from "./goods-instances.ts";
import { type Guest, placing, seatsOf } from "./guests.ts";
import { patient, ready, type Work } from "./incremental-loading.ts";
import type { Inside } from "./index.ts";
import { LEVEL, layout, planOf } from "./layout.ts";
import { panic } from "./panic.ts";
import type { Point } from "./plan.ts";
import type { Portal } from "./portal.ts";
import table from "./premises.json" with { type: "json" };
import { before, type House, type Premise, premisesOf } from "./premises.ts";
import { shelvesOf } from "./shelves.ts";
import { glassOf, storefront, timberOf } from "./shopfront.ts";
import { lampsAt, shell } from "./shoproom.ts";
import { stock } from "./stock.ts";
import { surroundings } from "./surroundings.ts";
import { swings } from "./swing.ts";
import { greets, tillAt } from "./till.ts";
import { type Public, visitors } from "./visitors.ts";

const NEAR = 32,
  FAR = 46,
  SHOWS = 15,
  MOST = 3,
  CLOSER = 5,
  REACH = 3,
  SCAN = 0.4,
  STANDS = 4,
  WAKE = 2.4,
  CELL = 128,
  PATIENCE = 600,
  SKY = 2,
  SUN = 0.95,
  QUIET = 0.2,
  PEOPLE = 9973,
  DOOR = 2.2,
  LEAVES = 9;
interface City {
  outdoors: THREE.Scene;
  renderer: THREE.WebGLRenderer;
  camera: THREE.PerspectiveCamera;
  view: () => Portal;
  blocks: () => ReadonlyMap<string, Block>;
  height: (x: number, y: number) => number | null;
  taken: () => readonly Point[][][] | null;
  frees: (at: Point, out: Point) => () => void;
  now: () => Inside | null;
}
type Shop = Inside & {
  premise: Premise;
  far: () => number;
  built: () => boolean;
  all: THREE.Group;
  people: () => readonly Guest[];
  front: THREE.Object3D;
  glass: ReturnType<typeof glassOf>;
  drawn: boolean;
  sights: () => readonly Seen[];
  room: ReturnType<typeof house>["room"];
  drop: () => void;
};
export const opens = ({ kind }: { kind: Pick<Premise["kind"], "hours"> }): boolean => {
  const { hour, style } = world.get(),
    row = hours.rooms.find((r) => r.room === kind.hours);
  return versionOf(style)?.open === true || (kind.hours ? !row || margin(row, day(), hour) > 0 : pours(hour));
};
const opensAt = ({ kind }: Pick<Premise, "kind">): Opens | null => {
  const row = hours.rooms.find((r) => r.room === kind.hours);
  return kind.hours ? (row ? opensNext(row, day(), world.get().hour) : null) : { days: 0, hour: taps };
};
export const street = ({ outdoors, renderer, camera, view, blocks, height, taken, frees, now }: City) => {
  const scene = new THREE.Scene(),
    prep = ready(renderer, scene, camera, () => {}),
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
    yield "frame";
    prep.light(sky);
    prep.light(sun);
    const listed = patient(stock);
    yield* wait(
      visitors(scene)
        .then((v) => {
          stands = v;
        })
        .catch((e) => {
          broken = true;
          console.warn("no shops along the street", String(e));
        }),
    );
    pieces.push(...(yield* listed()));
  };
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
    const { doors, within, base, peeked, room, sights } = house({
      outdoors,
      scene,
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
        yield* shelvesOf(pieces, plan, null),
        put,
        (g) => {
          goods = g;
        },
        { eye: () => ({ x: me.x, y: me.y, z: story.floor, look: me.look }), skin },
      );
      const came = yield* placing(story, puts, plan, (premise.seed % PEOPLE) + 1),
        much = hoursOf();
      guests = came
        .map((g, k) => ({ ...g, seed: (premise.seed % PEOPLE) + k }))
        .filter((g, k) => g.always || ((k * 61) % 100) / 100 < much);
      yield* prep.shaders();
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
      sights,
      room,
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
      step: (dt, _z, pace) => {
        if (!built) return;
        doors.step(dt, [panic.runs({ scene })], me.x, me.y, pace, () => true);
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
    look: (z: number): void => {
      for (const s of live)
        if (inn()) {
          if (!s.holds()) s.rest();
        } else s.look(z);
    },
    fronts: (): void => {
      for (const s of live) s.front.visible = s.holds() || (!inn() && s.drawn && s.sights().length > 0);
    },
    glass: () => live.filter((s) => s.front.visible).map((s) => s.glass),
    peek: (): Look[] => {
      const seen = live.filter((s) => (s.all.visible = s.sights().length > 0));
      if (!seen.length) return [];
      for (const s of seen) s.drawn = true;
      return [{ openings: seen.flatMap((s) => s.sights().map(({ o }) => o)), room: seen[0].room }];
    },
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
