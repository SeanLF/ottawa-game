import type * as THREE from "three";
import { cityOf } from "../../../base/city-styles/city.ts";
import type { Post, Topped } from "../../../base/core/body-collision.ts";
import { missing } from "../../../base/core/load-failure.ts";
import { oldWave, past } from "../../../base/core/old-city-check.ts";
import { CELL, me, name, uni } from "../../../base/core/runtime-globals.ts";
import { NOTHING } from "../../../base/core/solid-volume.ts";
import { world } from "../../../base/core/world-settings.ts";
import { dreamed } from "../../../base/drawing/wave.ts";
import { hallDoors } from "../../buildings/interiors/halls.ts";
import { keeps } from "../../buildings/old-town/look.json";
import { drives } from "../../ground/roads/road-network.ts";
import { potted } from "../../nature/plants/planters.ts";
import { atWater, skateway } from "../../nature/water/skateway.ts";
import { fenced } from "../../sport/courts/court-layouts.ts";
import { GLASS, type Met, meetsPart, type Triple } from "./aimed-surface.ts";
import bare from "./bare.json" with { type: "json" };
import { type barrier, fencePosts, type Line, panelBarrier, panels, without } from "./fences.ts";
import { covers } from "./ground-covers.ts";
import {
  absent,
  bared,
  drawnIn,
  inTheWay,
  nearestOf,
  type Taken,
  type Thing,
  takenOut,
  thingsOf,
  WAY,
} from "./ground-obstacles.ts";
import { type Group, stage } from "./instanced-items.ts";
import { type Item, solids } from "./item-meshes.ts";
import type { Fixture } from "./lamps.ts";
import { fixtureGroup } from "./light-fixtures.ts";
import { ALWAYS, displayAt, grouped, type Part, POOL, type Stand, standSpans } from "./part-layout.ts";
import { clearOf, inMonth, monthsOf, standing, under } from "./random-picks.ts";
import { benched } from "./seats.ts";
import { lines, type Row, stock } from "./shape-catalogue.ts";
import { FRONTS, signalStands } from "./signals.ts";
import { single } from "./single-object.ts";

interface Block {
  i: number;
  j: number;
  posts: (Topped<Post> & { dream: boolean; live?: () => boolean })[];
  pools?: Float32Array;
  lamps?: Pick<Group, "city" | "places" | "tones">[];
  things?: Float32Array;
}
export type Lent = [kind: string | number, x: number, y: number, face: number, seed: number, ...words: string[]];
export type Board = [ax: number, ay: number, bx: number, by: number, high: number];
export type Laid = { posts: Topped<Post>[]; clear: () => void };
const BARE: readonly { x: number; y: number; far: number; only?: string[] }[] = bare;
const STRIDE = 6,
  BROAD = 2.6,
  MOVED = 5,
  SOON = 24,
  WIDEST = 1500,
  DUG: Record<string, number> = { hydrant: 4, stop: 7, shelter: 7 };
const there = ({ city, months, old }: Pick<Group, "city" | "months" | "old">, x: number, y: number): boolean => {
  if (!inMonth(months, world.get().month)) return false;
  if (past(x, y)) return old === true;
  if (!city) return true;
  return (city === 2) === dreamed(uni.uWave.value, x, y);
};
const cell = (x: number, y: number) => name(Math.floor(x / CELL), Math.floor(y / CELL));
export const furniture = async (
  scene: THREE.Scene,
  blocks: Map<string, Block>,
  height: (x: number, y: number) => number | null,
  holds: (x: number, y: number, what: string) => boolean = () => false,
) => {
  const [{ data, shapes }, fences, doors] = await Promise.all([
      stock(),
      lines().catch(missing("the fences")),
      hallDoors(),
      drives(),
      skateway.catch(missing("the skateway")),
    ]),
    drawn = fences?.names.every((n) => shapes.has(n)) ?? false,
    { kinds = [], rows = {} } = data,
    set = stage(scene, shapes),
    lids = covers(scene, data.covers ?? {}, height),
    here = new Map<string, { parts: Part[]; items: Item[]; stands: Stand[] }>(),
    up = new Map<Block, Group[]>(),
    walls = new Map<Block, ReturnType<typeof barrier>>();
  const tops = new Map(
    [...shapes].map(([name, { near }]) => {
      near.computeBoundingBox();
      return [name, near.boundingBox?.max.y ?? Infinity];
    }),
  );
  for (const kind of kinds) {
    kind.low = under(kind, (shape) => tops.get(shape) ?? Infinity);
    kind.old = keeps.includes(kind.name);
  }
  const left = (key: string): Row[] =>
    clearOf(
      kinds,
      (rows[key] ?? []).filter(([kind, x, y]) => !holds(x, y, kinds[kind].name)),
      doors,
    );
  const poles = Map.groupBy(signalStands(data.signals), (s) => cell(s.x, s.y));
  const at = (key: string) => {
    const had = here.get(key);
    if (had) return had;
    const made = { ...standing(kinds, left(key)), stands: [...(poles.get(key) ?? [])] },
      [i, j] = key.split(",").map(Number);
    here.set(key, made);
    for (const l of drawn && fences
      ? fenced(key, fences.rows[key] ?? [], fences.names).flatMap((l) =>
          without(
            l,
            i,
            j,
            (x, y) =>
              atWater(x, y) ||
              BARE.some(
                (b) => Math.hypot(x - b.x, y - b.y) < b.far && (!b.only || b.only.includes(fences.names[l[0]])),
              ),
          ),
        )
      : []) {
      made.parts.push(...panels(l, i, j, fences?.names ?? []));
    }
    return made;
  };
  let front = FRONTS[cityOf(world.get().style).street];
  const lights = () => Map.groupBy(front.signals(data.signals), (p) => cell(...(p.foot ?? [p.x, p.y])));
  let signals = lights();
  const ground = (x: number, y: number) => height(x, y) ?? 0,
    groupedOf = (parts: readonly Part[]): Group[] =>
      grouped(
        parts.map((p) => (front.as[p.shape] ? { ...p, shape: front.as[p.shape] } : p)),
        ground,
      ),
    partsOf = (key: string): Part[] => [
      ...at(key).parts.map((p) => (front.as[p.shape] ? { ...p, shape: front.as[p.shape] } : p)),
      ...(signals.get(key) ?? []),
    ];
  const guests = new Map<
    string,
    { groups: Group[]; items: Item[]; wall?: ReturnType<typeof barrier>; things: Thing[]; parts: Part[] }
  >();
  const gone = absent(),
    lying = new Set<Group>(),
    down = new Map<Thing, Taken[]>(),
    bare2 = new Map<Thing, () => void>(),
    upright = new Map<string, Thing[]>();
  const bounds = (shape: string) => shapes.get(shape)?.near.boundingBox ?? null;
  const solidOf = (parts: readonly Part[], stands: readonly Stand[]) => {
    const spans = standSpans(parts, ground, (shape) => bounds(front.as[shape] ?? shape));
    for (const s of stands) s.span = spans.get(String(s.foot ?? [s.x, s.y])) ?? NOTHING;
    return panelBarrier(parts, ground, bounds, (p) => there(p, p.x, p.y));
  };
  const firm = solids<Block | string>({
    shape: (name) => shapes.get(name)?.near,
    styled: (name) => front.as[name] ?? name,
    ground,
    live: (item) => there(item, item.x, item.y) && !gone.post(item),
  });
  const lend = (key: string, things: readonly Lent[], boards: readonly Board[], display = false): void => {
    const lent = things.flatMap(([called, x, y, face, seed, ...words]): Row[] => {
        const kind = typeof called === "number" ? called : kinds.findIndex((k) => k.name === called);
        return kinds[kind] ? [[kind, x, y, face, seed, null, 1, ...words]] : [];
      }),
      { parts, items } = standing(kinds, lent),
      [i, j] = key.split(",").map(Number),
      shape = drawn ? (fences?.names.indexOf("fence_board") ?? -1) : -1,
      cm = (v: number) => Math.round(v * 100);
    for (const [ax, ay, bx, by, high] of shape < 0
      ? []
      : boards.filter(([ax, ay, bx, by]) => !atWater((ax + bx) / 2, (ay + by) / 2))) {
      const l: Line = [
        shape,
        cm(high),
        cm(Math.abs(ax + by)) % 9973,
        cm(ax - i * CELL),
        cm(ay - j * CELL),
        cm(bx - ax),
        cm(by - ay),
      ];
      parts.push(...panels(l, i, j, fences?.names ?? []));
    }
    if (display) displayAt(parts, items, bounds);
    forgets(key);
    firm.firms(key, items);
    guests.set(key, {
      groups: groupedOf(parts),
      items,
      wall: solidOf(parts, []),
      things: thingsOf(key, lent, parts, kinds, firm.of),
      parts,
    });
    stale = true;
  };
  const back = (key: string): void => {
    forgets(key);
    firm.loosens(key);
    stale = guests.delete(key) || stale;
  };
  let laid = 0;
  const light = (fixtures: readonly Fixture[]): Laid => {
    if (!fixtures.length) return { posts: [], clear: () => {} };
    const key = `lamp:${(laid += 1)}`;
    forgets(key);
    guests.set(key, { groups: [fixtureGroup(fixtures)], items: [], things: [], parts: [], wall: solidOf([], []) });
    stale = true;
    return { posts: [], clear: () => back(key) };
  };
  let last = { x: 1e9, y: 1e9, lift: 0, wave: 0, month: 0, old: false },
    stale = true,
    shown = 0,
    turns = 0;
  const step = (): void => {
    lids.step();
    firm.step();
    for (const b of up.keys())
      if (blocks.get(name(b.i, b.j)) !== b) {
        up.delete(b);
        walls.delete(b);
        firm.loosens(b);
        forgets(name(b.i, b.j));
        stale = true;
      }
    for (const [key, b] of blocks) {
      if (up.has(b)) continue;
      const { stands, items } = at(key),
        parts = partsOf(key);
      const groups = grouped(parts, ground),
        lights = groups.filter((g) => g.shape === POOL && g.city !== 2 && !g.lightEdge);
      up.set(b, groups);
      walls.set(b, solidOf(parts, stands));
      firm.firms(b, items);
      b.things = Float32Array.from(
        left(key).flatMap(([kind, x, y]) => {
          const what = DUG[kinds[kind].name];
          return what ? [x, y, 0, what, 0, 0, 0] : [];
        }),
      );
      b.pools = Float32Array.from(lights.flatMap((g) => [...g.places]));
      for (const s of stands)
        b.posts.push({
          x: s.x,
          y: s.y,
          r: s.r,
          low: s.low,
          get span() {
            return s.span ?? NOTHING;
          },
          dream: false,
          live: () => there(s, s.x, s.y) && !gone.post(s),
        });
      if (parts.length) stale = true;
    }
    set.glow(uni.uNight.value, me.x, me.y);
    const asked = FRONTS[cityOf(world.get().style).street];
    if (asked !== front) {
      for (const t of [...down.keys()]) stands(t, []);
      front = asked;
      signals = lights();
      upright.clear();
      for (const b of up.keys()) {
        const key = name(b.i, b.j),
          parts = partsOf(key);
        up.set(b, groupedOf(parts));
        walls.set(b, solidOf(parts, at(key).stands));
        firm.firms(b, at(key).items);
      }
      for (const [key, g] of guests) {
        g.groups = groupedOf(g.parts);
        g.wall = solidOf(g.parts, []);
        firm.firms(key, g.items);
      }
      stale = true;
    }
    const wave = oldWave() ? -uni.uFront.value.z : Math.min(WIDEST, uni.uWave.value.z),
      { month } = world.get(),
      old = past();
    if (
      !stale &&
      wave === last.wave &&
      month === last.month &&
      old === last.old &&
      Math.hypot(me.x - last.x, me.y - last.y, me.lift - last.lift) < MOVED
    )
      return;
    last = { x: me.x, y: me.y, lift: me.lift, wave, month, old };
    stale = false;
    firm.asks(me.x, me.y, SOON);
    const all = [...up.values(), ...Array.from(guests.values(), (g) => g.groups), [...lying]].flat();
    shown = set.show(all, me.x, me.y, me.lift, there);
    potted(all, there);
  };
  const glowing = new Map<string, Group[]>();
  const glows = (i: number, j: number, ground: (x: number, y: number) => number | null): Group[] => {
    const key = name(i, j),
      had = glowing.get(key);
    if (had) return had;
    const pools = at(key).parts.filter((p) => p.shape === POOL);
    if (pools.some((p) => ground(p.x, p.y) === null)) return [];
    const made = grouped(pools, (x, y) => ground(x, y) ?? 0);
    glowing.set(key, made);
    return made;
  };
  const ready = (i: number, j: number): boolean => {
    const b = blocks.get(name(i, j));
    return b !== undefined && up.has(b);
  };
  const posts = (x: number, y: number, room: number): Topped<Post>[] => {
    const near = (key: string) => {
      const block = blocks.get(key);
      return [block && walls.get(block), guests.get(key)?.wall];
    };
    return [...fencePosts(near, x, y, room).filter((p) => !gone.fence(p.x, p.y)), ...firm.posts(x, y, room)];
  };
  benched(
    (x, y) =>
      [...up]
        .flatMap(([b, groups]) =>
          Math.abs((b.i + 0.5) * CELL - x) < CELL && Math.abs((b.j + 0.5) * CELL - y) < CELL ? groups : [],
        )
        .concat([...guests.values()].flatMap((g) => g.groups)),
    there,
  );
  const patios = (): { x: number; y: number; face: number; seed: number }[] =>
    [...up.keys()].flatMap((b) =>
      (rows[name(b.i, b.j)] ?? [])
        .filter(
          ([kind, x, y]) =>
            kinds[kind].name.startsWith("patio") &&
            there(
              { city: kinds[kind].city, months: kinds[kind].months ? monthsOf(kinds[kind].months) : ALWAYS },
              x,
              y,
            ) &&
            !gone.post({ x, y }),
        )
        .map(([, x, y, face, seed]) => ({ x, y, face, seed })),
    );
  const near = (x: number, y: number, room: number): Thing[] => {
    const cells = new Set([
        cell(x - room, y - room),
        cell(x + room, y - room),
        cell(x - room, y + room),
        cell(x + room, y + room),
      ]),
      out: Thing[] = [];
    for (const key of cells) {
      if (!blocks.has(key) && !guests.has(key)) continue;
      const had =
        upright.get(key) ??
        (() => {
          const parts = partsOf(key),
            [i, j] = key.split(",").map(Number),
            poles = data.signals.poles.filter(([px, py]) => Math.floor(px / CELL) === i && Math.floor(py / CELL) === j);
          const made = [
            ...thingsOf(key, left(key), parts, kinds, firm.of),
            ...poles.map(
              ([px, py, size]): Thing => ({
                name: ["signal_pole", "signal_post", "signal_short"][size],
                x: px,
                y: py,
                cell: key,
                r: 0.15,
                of: { city: 1, months: ALWAYS },
              }),
            ),
          ];
          upright.set(key, made);
          return made;
        })();
      for (const t of [...had, ...(guests.get(key)?.things ?? [])])
        if (Math.abs(t.x - x) < room + 1.5 && Math.abs(t.y - y) < room + 1.5 && !down.has(t) && there(t.of, t.x, t.y))
          out.push(t);
    }
    return out;
  };
  const made = (t: Thing): [parts: Part[], groups: Group[]] => {
    const groups = [
        ...[...up].filter(([b]) => name(b.i, b.j) === t.cell).flatMap(([, g]) => g),
        ...(guests.get(t.cell)?.groups ?? []),
      ],
      on = (p: Part): boolean =>
        t.span
          ? p.x === t.x && p.y === t.y && p.shape === t.name
          : !p.ends && Math.hypot((p.foot?.[0] ?? p.x) - t.x, (p.foot?.[1] ?? p.y) - t.y) < 0.03,
      parts = [...partsOf(t.cell), ...(guests.get(t.cell)?.parts ?? [])].filter(on);
    return [parts, groups];
  };
  const fells = (t: Thing): Taken[] => {
    turns += 1;
    const taken = takenOut(...made(t));
    gone.add(t);
    down.set(t, taken);
    stale = true;
    return taken;
  };
  const bares = (t: Thing): void => {
    if (bare2.has(t)) return;
    bare2.set(t, bared(...made(t)));
    stale = true;
  };
  const glazes = (t: Thing): void => {
    bare2.get(t)?.();
    bare2.delete(t);
    stale = true;
  };
  const aimed = (from: Triple, way: Triple, reach: number): (Met & { thing: Thing }) | null => {
    const eye: Triple = [from[0], from[2], -from[1]],
      to: Triple = [way[0], way[2], -way[1]],
      asked = new Set<Thing>(),
      flat = Math.hypot(way[0], way[1]) || 1e-6;
    let best = null as (Met & { thing: Thing }) | null;
    for (let d = 0; d < (best?.far ?? reach) * flat + STRIDE; d += STRIDE) {
      for (const thing of near(from[0] + (way[0] / flat) * d, from[1] + (way[1] / flat) * d, STRIDE / 2 + BROAD)) {
        if (asked.has(thing)) continue;
        asked.add(thing);
        const n = nearestOf(thing, from[0] + (way[0] / flat) * d, from[1] + (way[1] / flat) * d),
          along = ((n.x - from[0]) * way[0] + (n.y - from[1]) * way[1]) / flat,
          off = Math.abs((n.x - from[0]) * way[1] - (n.y - from[1]) * way[0]) / flat;
        if (along < -BROAD || (!thing.span && off > BROAD)) continue;
        for (const { g, k } of drawnIn(...made(thing))) {
          const shape = shapes.get(g.shape)?.near,
            met: Met | null | undefined =
              shape && meetsPart(shape, g.places.subarray(k * 16, k * 16 + 16), eye, to, best?.far ?? reach);
          if (met && !(met.look === GLASS && bare2.has(thing)))
            best = { ...met, normal: [met.normal[0], -met.normal[2], met.normal[1]], thing };
        }
      }
    }
    return best;
  };
  const lies = (t: Thing, parts: readonly Taken[], places: readonly Float32Array[]): Group[] => {
    const made = parts.flatMap(({ shape, tone }, k): Group[] =>
      set.lights(shape) ? [] : [{ shape, reach: 220, near: 40, places: places[k], tones: tone, count: 1, ...t.of }],
    );
    for (const g of made) lying.add(g);
    stale = true;
    return made;
  };
  const lifts = (groups: readonly Group[]): void => {
    for (const g of groups) lying.delete(g);
    stale = true;
  };
  const stands = (t: Thing, groups: readonly Group[]): void => {
    turns += 1;
    for (const g of groups) lying.delete(g);
    for (const p of down.get(t) ?? []) p.back();
    down.delete(t);
    gone.drop(t);
    stale = true;
  };
  const forgets = (key: string): void => {
    for (const t of [...down.keys()])
      if (t.cell === key) {
        down.delete(t);
        gone.drop(t);
      }
    for (const t of [...bare2.keys()]) if (t.cell === key) bare2.delete(t);
  };
  const frees = (door: readonly [number, number], out: readonly [number, number]): (() => void) => {
    const all = near(...door, WAY).filter((t) => inTheWay(t, door, out));
    for (const t of all) fells(t);
    return () => {
      for (const t of all) stands(t, []);
    };
  };
  return {
    step,
    posts,
    ready,
    glows,
    near,
    aimed,
    bares,
    glazes,
    isBare: (t: Thing) => bare2.has(t),
    fells,
    lies,
    lifts,
    stands,
    frees,
    skin: set.skin,
    turns: () => turns,
    isDown: (t: Thing) => down.has(t),
    loose: set.loose,
    lend,
    make: (i: number, w?: readonly string[]) => Promise.resolve(single(kinds, i, set.loose, w)),
    light,
    back,
    patios,
    list: { kinds, rows },
    bounds,
    shown: () => shown,
    beds: set.beds,
    lids: lids.mesh,
  };
};
