import * as THREE from "three";
import { MeshoptDecoder } from "three/addons/libs/meshopt_decoder.module.js";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { mixed } from "../../../base/contracts/vehicle-mix.ts";
import type { Post, Topped } from "../../../base/core/body-collision.ts";
import { past } from "../../../base/core/old-city-check.ts";
import { me, name, uni } from "../../../base/core/runtime-globals.ts";
import { world } from "../../../base/core/world-settings.ts";
import type { Harm } from "../../../life/damage/dents-and-panes.ts";
import { standsIn } from "../../../life/damage/parked-damage.ts";
import rules from "../../../life/traffic/traffic.json" with { type: "json" };
import { garage, packed, type Vehicle, type Yard } from "../../../life/traffic/vehicle-renderer.ts";
import { keeps, wild } from "../../buildings/old-town/farmland.ts";
import { sourced } from "../../ground/city-blocks/data-coverage.ts";
import type { Board, furniture, Lent } from "../../street/furniture/index.ts";
import type { Piece } from "../distance/far-tiles.ts";
import { guests, type Plot, plotOf, type Spot } from "../plants/shrubs.ts";
import { KINDS } from "../plants/tree-kinds.ts";
import { type Grove, sow } from "../plants/trees.ts";
import { trunksOf } from "../plants/trunks.ts";
import { pondAt } from "../water/skateway.ts";
import { CELL, crownsIn, type Names, type Square, square, squareOf, thingsIn } from "./yard-data.ts";
import { beside, type Car, type Garden, gardenOf, lotsOf, outside } from "./yard-layout.ts";

const HOME = "/models/far/",
  NEAR = 300,
  DROP = 384,
  MOST = 110,
  CARS = 160,
  CLOSE = 45,
  BIG = 5,
  HEDGE = 3.6,
  LAWN = 255,
  GAP = 6.5,
  FAR = [99, 99],
  KEPT = 9,
  FADE = 0.8,
  KINDSOF = ["sedan", "suv", "hatch", "van"],
  PARKED = Object.fromEntries(Object.entries(rules.cars.kinds).filter(([id]) => KINDSOF.includes(id)));
interface World {
  height: (x: number, y: number) => number | null;
  near: (x: number, y: number) => Piece | undefined;
  hide: (i: number, j: number, share: number) => void;
  stuff: () => Awaited<ReturnType<typeof furniture>> | null;
  clock: () => number;
}
interface Cell {
  i: number;
  j: number;
  key: string;
  grove: Grove;
  plot: Plot;
  cars: {
    x: number;
    y: number;
    z: number;
    face: number;
    kind: number;
    toss: number;
    paint: number;
    tint: string;
    harm?: Harm;
    rings?: number;
  }[];
  posts: Topped<Post>[];
  share: number;
}
const chosen = (list: Record<string, number>, at: number): string => {
  let left = at * Object.values(list).reduce((a, b) => a + b, 0);
  return Object.entries(list).find(([, w]) => (left -= w) < 0)?.[0] ?? Object.keys(list)[0];
};
export const yards = async (scene: THREE.Scene, { height, near, hide, stuff, clock }: World) => {
  const { names, trees, pieces } = await fetch(`${HOME}yards-1.json`).then((r) => {
    if (!r.ok) throw new Error(`the yards ${r.status}`);
    return r.json() as Promise<Names>;
  });
  const known = new Set(pieces.map(([a, b]) => `${a}_${b}`)),
    squares = new Map<string, Square | null>(),
    cells = new Map<string, Cell>(),
    going = new Map<string, Cell>();
  let lot: Yard | null = null,
    asked = false,
    seen = { x: 1e9, y: 1e9 },
    busy = false,
    stale = true,
    parked = { x: 1e9, y: 1e9, dream: false, light: true, style: "" };
  let era = past();
  const away = (i: number, j: number): number =>
    Math.hypot(
      Math.max(i * CELL - me.x, 0, me.x - (i + 1) * CELL),
      Math.max(j * CELL - me.y, 0, me.y - (j + 1) * CELL),
    );
  const load = async (a: number, b: number): Promise<void> => {
    const key = `${a}_${b}`;
    busy = true;
    try {
      const r = await fetch(`${HOME}yard_${key}-1.bin`);
      if (!r.ok) throw new Error(`${r.url} ${r.status}`);
      squares.set(
        key,
        square(
          a,
          b,
          await new Response((r.body as ReadableStream).pipeThrough(new DecompressionStream("gzip"))).arrayBuffer(),
        ),
      );
      for (const old of squares.keys()) if (squares.size > KEPT && old !== key) squares.delete(old);
    } catch (e) {
      squares.set(key, null);
      console.warn("no yard", String(e));
    }
    busy = false;
  };
  const park = async (): Promise<void> => {
    asked = true;
    const list = await fetch("/models/rides/index.json?3").then((r) => r.json() as Promise<Vehicle[]>);
    lot = await garage(
      scene,
      new GLTFLoader().setMeshoptDecoder(MeshoptDecoder),
      KINDSOF.flatMap((id) => list.find((v) => v.id === id) ?? []),
      CARS,
      false,
    );
    lot.cars.name = "yard cars";
    parked.x = 1e9;
  };
  const raise = (i: number, j: number, s: Square, piece: Piece): Cell => {
    const key = name(i, j),
      lots = lotsOf(piece, i, j),
      born = clock(),
      z = (x: number, y: number): number => height(x, y) ?? 0;
    const free = (x: number, y: number, room: number): boolean =>
      pondAt(x, y) === null &&
      lots.homes.every((h) => Math.abs(h.x - x) + Math.abs(h.y - y) > 60 || outside(h, x, y) > room);
    const garden: Garden = era
        ? { bushes: [], trees: [], seats: [], cars: [] }
        : gardenOf(lots, (x, y) => free(x, y, 0.5)),
      things = thingsIn(s, names, i, j),
      rows: number[] = [],
      sort: number[] = [],
      bushes: Spot[] = garden.bushes.map((b) => ({ ...b, z: z(b.x, b.y) })),
      posts: Topped<Post>[] = [],
      list: Lent[] = [],
      fences: Board[] = [];
    const tree = (x: number, y: number, high: number, wide: number, kind: number, dream: boolean): void => {
      if (era && !keeps(x, y)) return;
      rows.push(x, y, z(x, y), high, wide, dream ? 1 : 0);
      sort.push(kind + 1);
    };
    const alone = (x: number, y: number): boolean => {
      for (let k = 0; k < rows.length; k += 6) if (Math.hypot(rows[k] - x, rows[k + 1] - y) < GAP) return false;
      return true;
    };
    for (const t of things) {
      const kind = names.indexOf(t.name);
      if (kind < trees) {
        if (free(t.x, t.y, 1)) tree(t.x, t.y, t.a / 8, t.b / 8, KINDS.indexOf(t.name as (typeof KINDS)[number]), false);
      } else if (era) continue;
      else if (t.name === "fence" || t.name === "hedge") {
        const long = t.a / 16,
          ux = Math.cos(t.turn),
          uy = Math.sin(t.turn),
          high = t.b / 64,
          n = Math.max(1, Math.ceil(long / HEDGE));
        if (t.name === "fence")
          fences.push([
            t.x - (ux * long) / 2,
            t.y - (uy * long) / 2,
            t.x + (ux * long) / 2,
            t.y + (uy * long) / 2,
            high,
          ]);
        else
          for (let k = 0; k < n; k += 1) {
            const u = ((k + 0.5) / n - 0.5) * long,
              x = t.x + ux * u,
              y = t.y + uy * u;
            bushes.push({ kind: "cedar", x, y, z: z(x, y), high, wide: long / n + 0.15, deep: 0.9, turn: t.turn });
            posts.push({ x, y, r: 0.5, tall: high });
          }
      } else list.push([t.name, t.x, t.y, t.turn, t.a * 39]);
    }
    for (const c of crownsIn(s, i, j, MOST))
      if (free(c.x, c.y, 1.4) && beside(lots.ways, c.x, c.y, 0.7))
        tree(c.x, c.y, c.high, Math.min(c.high * 0.75, 3 + c.high * 0.42), -1, false);
    if (era) for (const t of wild(i, j)) if (pondAt(t.x, t.y) === null) tree(t.x, t.y, t.high, t.wide, t.kind, false);
    for (const t of garden.trees)
      if (alone(t.x, t.y)) tree(t.x, t.y, t.high, t.wide, KINDS.indexOf(t.name as (typeof KINDS)[number]), t.dream);
    for (const t of garden.seats) list.push([t.name, t.x, t.y, t.face, t.seed]);
    const x0 = i * CELL,
      y0 = j * CELL,
      grove = sow(
        new Float32Array(rows),
        born,
        x0,
        y0,
        z(x0 + CELL / 2, y0 + CELL / 2),
        () => FAR,
        new Float32Array(sort),
        () => LAWN,
      ),
      plot = plotOf(x0 + CELL / 2, y0 + CELL / 2, bushes, born);
    for (const { x, y, z, r, tall, dream } of trunksOf(grove)) if (!dream) posts.push({ x, y, z, r, tall });
    const cars = garden.cars.map((c: Car) => ({
      tint: chosen(rules.cars.paints, (c.seed % 101) / 101),
      x: c.x,
      y: c.y,
      z: z(c.x, c.y),
      face: c.face,
      kind: 0,
      toss: (c.seed % 97) / 97,
      paint: packed(new THREE.Color(chosen(rules.cars.paints, (c.seed % 101) / 101))),
    }));
    guests.add(plot);
    stuff()?.lend(key, list, fences);
    return { i, j, key, grove, plot, cars, posts, share: 0 };
  };
  const raze = (c: Cell): void => {
    guests.delete(c.plot);
    stuff()?.back(c.key);
  };
  const up = new THREE.Vector3(0, 1, 0),
    place = new THREE.Matrix4(),
    tone = new THREE.Vector4();
  const carless = (): boolean => Boolean(me.dream) || past();
  const sortOf = ({ x, y, toss }: { x: number; y: number; toss: number }): number =>
    KINDSOF.indexOf(chosen(mixed(PARKED, world.get().style, [x, y]), toss));
  const show = (yard: Yard): void => {
    const near1 =
      carless() || me.lift > BIG * 40
        ? []
        : [...cells.values()]
            .flatMap((c) => c.cars)
            .map((c) => ({ c, far: Math.hypot(c.x - me.x, c.y - me.y, me.lift) }))
            .sort((a, b) => a.far - b.far)
            .slice(0, CARS);
    for (const { c } of near1) c.kind = sortOf(c);
    yard.cars.visible = near1.length > 0;
    standsIn(
      "yards",
      near1.map(({ c }, draw) => {
        const { id, front, rear, wide, tall } = yard.list[c.kind];
        return Object.assign(c, {
          model: id,
          front,
          rear,
          wide,
          tall,
          dx: Math.cos(c.face),
          dy: Math.sin(c.face),
          draw,
          yard,
        });
      }),
    );
    for (let k = 0; k < CARS; k += 1) {
      const at = near1[k];
      yard.cars.setVisibleAt(k, Boolean(at));
      if (!at) {
        yard.harm.clean(k);
        continue;
      }
      const { c, far } = at;
      place.makeRotationAxis(up, c.face + Math.PI / 2).setPosition(c.x, c.z + 0.03, -c.y);
      yard.cars.setGeometryIdAt(k, yard.shapeAt[c.kind * 2 + (far < CLOSE ? 0 : 1)]).setMatrixAt(k, place);
      yard.cars.setColorAt(
        k,
        tone.set(yard.harm.stain(k, c.kind, c.paint, c.harm, place), 0, 0, 0) as unknown as THREE.Color,
      );
    }
  };
  const step = (dt: number): void => {
    for (const c of cells.values())
      if (c.share < 1) {
        c.share = Math.min(1, c.share + dt / FADE);
        hide(c.i, c.j, c.share);
      }
    for (const [key, c] of going) {
      c.share -= dt / FADE;
      hide(c.i, c.j, Math.max(0, c.share));
      if (c.share <= 0) going.delete(key);
    }
    if (
      lot &&
      (Math.hypot(me.x - parked.x, me.y - parked.y) > 6 ||
        carless() !== parked.dream ||
        uni.uNight.value < 0.8 !== parked.light ||
        world.get().style !== parked.style)
    ) {
      parked = { x: me.x, y: me.y, dream: carless(), light: uni.uNight.value < 0.8, style: world.get().style };
      show(lot);
    }
    if (era !== past()) {
      era = past();
      stale = true;
      for (const c of cells.values()) {
        raze(c);
        going.set(c.key, c);
      }
      cells.clear();
    }
    if (busy || !stuff() || (!stale && Math.hypot(me.x - seen.x, me.y - seen.y) < 8)) return;
    for (const c of cells.values())
      if (away(c.i, c.j) > DROP) {
        raze(c);
        cells.delete(c.key);
        going.set(c.key, c);
      }
    const reach = me.lift > NEAR ? 0 : NEAR,
      i0 = Math.floor(me.x / CELL),
      j0 = Math.floor(me.y / CELL),
      n = Math.ceil(NEAR / CELL);
    let best: [i: number, j: number, far: number] | null = null,
      wait = false;
    for (let i = i0 - n; i <= i0 + n; i += 1)
      for (let j = j0 - n; j <= j0 + n; j += 1) {
        const far = away(i, j),
          [a, b] = squareOf(i, j),
          key = `${a}_${b}`;
        if (far >= reach || sourced(i, j) || cells.has(name(i, j)) || !known.has(key) || squares.get(key) === null)
          continue;
        if (!near((i + 0.5) * CELL, (j + 0.5) * CELL)) {
          wait = true;
          continue;
        }
        if (!best || far < best[2]) best = [i, j, far];
      }
    if (!best) {
      stale = wait;
      seen = { x: me.x, y: me.y };
      return;
    }
    stale = true;
    const [i, j] = best,
      [a, b] = squareOf(i, j),
      s = squares.get(`${a}_${b}`),
      piece = near((i + 0.5) * CELL, (j + 0.5) * CELL);
    if (!s) {
      void load(a, b);
      return;
    }
    if (!piece) return;
    const made = raise(i, j, s, piece);
    made.share = going.get(made.key)?.share ?? 0;
    going.delete(made.key);
    cells.set(made.key, made);
    parked.x = 1e9;
    if (!asked && made.cars.length)
      void park().catch((e) => {
        console.warn("no parked cars", String(e));
      });
  };
  const groves = function* (): Iterable<Grove> {
    for (const c of cells.values()) yield c.grove;
  };
  const posts = (x: number, y: number, room: number): Topped<Post>[] => {
    const out: Topped<Post>[] = [];
    for (let i = Math.floor((x - 4) / CELL); i <= Math.floor((x + 4) / CELL); i += 1)
      for (let j = Math.floor((y - 4) / CELL); j <= Math.floor((y + 4) / CELL); j += 1) {
        const c = cells.get(name(i, j));
        if (!c) continue;
        for (const p of c.posts) if (Math.abs(p.x - x) < room + p.r && Math.abs(p.y - y) < room + p.r) out.push(p);
        if (lot && !carless())
          for (const p of c.cars)
            if (Math.abs(p.x - x) + Math.abs(p.y - y) < 6)
              for (const u of [-1.6, 0, 1.6])
                out.push({
                  x: p.x + Math.cos(p.face) * u,
                  y: p.y + Math.sin(p.face) * u,
                  r: 0.95,
                  tall: lot.list[p.kind].tall,
                });
      }
    return out;
  };
  const car = (
    x: number,
    y: number,
    far: number,
  ): { model: string; paint: string; x: number; y: number; z: number; face: number; take: () => void } | null => {
    if (carless()) return null;
    const c = cells.get(name(Math.floor(x / CELL), Math.floor(y / CELL))),
      all = [
        c,
        ...[-1, 0, 1].flatMap((i) =>
          [-1, 0, 1].map((j) => cells.get(name(Math.floor(x / CELL) + i, Math.floor(y / CELL) + j))),
        ),
      ].flatMap((cell) => cell?.cars.map((p) => ({ p, cell })) ?? []);
    const best = all
      .map((o) => ({ ...o, off: Math.hypot(o.p.x - x, o.p.y - y) }))
      .filter(({ off }) => off < far)
      .sort((a, b) => a.off - b.off)[0];
    if (!best) return null;
    const { p, cell } = best;
    return {
      model: KINDSOF[p.kind],
      paint: p.tint,
      x: p.x,
      y: p.y,
      z: p.z,
      face: p.face,
      take: () => {
        cell.cars.splice(cell.cars.indexOf(p), 1);
        if (lot) show(lot);
      },
    };
  };
  return { step, groves, posts, cells, car };
};
