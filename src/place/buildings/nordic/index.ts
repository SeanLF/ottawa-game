import * as THREE from "three";
import { cityOf, shows } from "../../../base/city-styles/city.ts";
import type { Tile } from "../../../base/contracts/answers.ts";
import { way } from "../../../base/core/public-paths.ts";
import { floats, stands, uni } from "../../../base/core/runtime-globals.ts";
import { world } from "../../../base/core/world-settings.ts";
import { resting } from "../../../base/drawing/idle-worker-pool.ts";
import { workerRest } from "../../../base/quality/settings.ts";
import type { Block } from "../../ground/city-blocks/block.ts";
import { drives, type Kerb, kerbs } from "../../ground/roads/road-network.ts";
import { outlines, type Side, shutBy } from "../houses/footprint-sides.ts";
import { whose } from "../houses/house-lots.ts";
import { skins } from "./facade-materials.ts";
import { type Box, type Grid, heightAt } from "./height-grid.ts";
import { freeCorners, seedAt } from "./house-plots.ts";
import type { Asked, Built, Site } from "./nordic.worker.ts";
import place from "./place.json" with { type: "json" };

const LEAST = 28,
  LONG = 12,
  PATIENCE = 4000,
  REACH = 24,
  STREET = 4,
  OPEN = 12;
const CLEAR = new Set(["glass", "lit", "shop", "glow"]);
const ROUND = [
  [1, 0],
  [-1, 0],
  [0, 1],
  [0, -1],
] as const;
const inside = (i: number, j: number): boolean =>
  i >= place.from[0] && i <= place.to[0] && j >= place.from[1] && j <= place.to[1];
const areas = (own: readonly number[], walls: Float32Array) => {
  const sum = own.map(() => ({ top: 0, area: 0 }));
  for (let k = 0; k < walls.length; k += 8) {
    const s = sum[walls[k + 7]];
    s.top = Math.max(s.top, walls[k + 5]);
    if (!walls[k + 4]) s.area += (walls[k] * walls[k + 3] - walls[k + 2] * walls[k + 1]) / 2;
  }
  return sum;
};
type Marks = { own: ReadonlySet<number>; bare: ReadonlySet<number> };
interface Chunk {
  near: THREE.Group;
  far: THREE.Group;
  x: number;
  y: number;
}
interface Stood {
  block: Block;
  turn: number;
  group: THREE.Group;
  chunks: Chunk[];
  grids: Grid[];
}
const chunksOf = (box: Box): string[] => {
  const out: string[] = [],
    i0 = Math.floor(box.x0 / place.chunk),
    i1 = Math.floor((box.x1 - 1e-6) / place.chunk),
    j0 = Math.floor(box.y0 / place.chunk),
    j1 = Math.floor((box.y1 - 1e-6) / place.chunk);
  for (let j = j0; j <= j1; j += 1) for (let i = i0; i <= i1; i += 1) out.push(`${i},${j}`);
  return out;
};

export const nordic = (scene: THREE.Scene, blockAt: (i: number, j: number) => Block | undefined) => {
  const taken = new Map<string, ReadonlySet<number>>(),
    up = new Map<string, Stood>(),
    seen = new Map<string, number>(),
    grids = new Map<string, Set<Grid>>(),
    work = resting(
      1,
      () => new Worker(new URL("./nordic.worker.ts", import.meta.url), { type: "module" }),
      workerRest,
      (message) => message ?? "the house generator did not load",
    );
  let near: ((x: number, y: number) => Kerb | null) | null = null,
    turn = 0;
  drives().then(
    ({ ways }) => {
      near = kerbs(ways);
    },
    (e) => {
      console.warn("no streets for the generated houses", String(e));
    },
  );
  const marksFor = async <M extends Marks>(i: number, j: number, marks: M): Promise<M> => {
    if (!inside(i, j) || !cityOf(world.get().style).houses) {
      taken.delete(`${i},${j}`);
      return marks;
    }
    const tile = (await (await fetch(way(`/tile/${i}/${j}`))).json()) as Tile,
      sizes = areas(tile.own, floats(tile.walls)),
      mine = new Set(
        tile.own.filter(
          (own, b) =>
            !marks.own.has(own) &&
            !marks.bare.has(own) &&
            sizes[b].top >= place.lowest &&
            sizes[b].top <= place.tallest &&
            Math.abs(sizes[b].area) >= LEAST,
        ),
      );
    taken.set(`${i},${j}`, mine);
    return { ...marks, own: new Set([...marks.own, ...mine]), bare: new Set([...marks.bare, ...mine]) };
  };
  const streetAt = ({ a, b }: Side, solid: (x: number, y: number) => boolean): boolean => {
    const l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1,
      nx = (b[1] - a[1]) / l,
      ny = -(b[0] - a[0]) / l,
      x = (a[0] + b[0]) / 2,
      y = (a[1] + b[1]) / 2;
    if (l < STREET) return false;
    for (let d = 1.5; d < REACH; d += 2) {
      if (solid(x + nx * d, y + ny * d)) return d > OPEN;
      if ((near?.(x + nx * d, y + ny * d)?.off ?? 99) < 1) return true;
    }
    return true;
  };
  const sitesOf = (block: Block, mine: ReadonlySet<number>): Site[] => {
    const crowds = [[0, 0], ...ROUND].flatMap(([a, b]) => {
      const t = blockAt(block.i + a, block.j + b);
      return t ? [{ t, at: whose(t.whole) }] : [];
    });
    return block.own.flatMap((own, k) => {
      if (!mine.has(own)) return [];
      const [ring] = outlines(block.whole, block.feet, k);
      if (!ring) return [];
      const solid = (x: number, y: number) => crowds.some(({ t, at }) => at(x, y, t === block ? k : -1) >= 0),
        built = (x: number, y: number) =>
          crowds.some(({ t, at }) => {
            const h = at(x, y, t === block ? k : -1);
            return h >= 0 && (outlines(t.whole, t.feet, h)[0]?.top ?? 0) >= place.lowest;
          }),
        { sides, base, top } = ring,
        shut = sides.map((s) => shutBy(s, solid)),
        front = sides.map(
          (s, n) => !shut[n] && streetAt(s, Math.hypot(s.b[0] - s.a[0], s.b[1] - s.a[1]) < LONG ? solid : built),
        );
      if (!front.includes(true)) {
        const long = sides.map(({ a, b }, n) => (shut[n] ? 0 : Math.hypot(b[0] - a[0], b[1] - a[1])));
        front[long.indexOf(Math.max(...long))] = true;
      }
      return [
        {
          sides,
          front,
          shut,
          free: freeCorners(sides, solid),
          feet: sides.map((s) => s.foot),
          base,
          top,
          seed: seedAt(...sides[0].a),
        },
      ];
    });
  };
  const drop = (s: Stood): void => {
    scene.remove(s.group);
    s.group.traverse((o) => {
      if (o instanceof THREE.Mesh) o.geometry.dispose();
    });
    for (const g of s.grids)
      for (const key of chunksOf(g.box)) {
        const set = grids.get(key);
        set?.delete(g);
        if (set?.size === 0) grids.delete(key);
      }
    s.grids = [];
  };
  const built = ({ key, turn: of, parts, grids: found, houses, ms }: Built): void => {
    const s = up.get(key);
    if (s?.turn !== of) return;
    const chunks = new Map<string, Chunk>();
    let heavy = 0;
    for (const { chunk, near: fine, skin, at, tint, uv, normal } of parts) {
      const [i, j] = chunk.split(",").map(Number),
        had = chunks.get(chunk) ?? {
          near: new THREE.Group(),
          far: new THREE.Group(),
          x: (i + 0.5) * place.chunk,
          y: (j + 0.5) * place.chunk,
        },
        g = new THREE.BufferGeometry();
      if (!chunks.has(chunk)) {
        chunks.set(chunk, had);
        for (const o of [had.near, had.far]) {
          o.position.set(i * place.chunk, 0, -j * place.chunk);
          s.group.add(o);
        }
      }
      g.setAttribute("position", new THREE.BufferAttribute(at, 3));
      g.setAttribute("color", new THREE.BufferAttribute(tint, 3, true));
      g.setAttribute("uv", new THREE.BufferAttribute(uv, 2));
      g.setAttribute("normal", new THREE.BufferAttribute(normal, 4, true));
      g.computeBoundingSphere();
      const m = new THREE.Mesh(g, skins[skin]);
      m.castShadow = !CLEAR.has(skin);
      m.receiveShadow = true;
      (fine ? had.near : had.far).add(m);
      if (fine) heavy += at.length / 9;
    }
    s.chunks = [...chunks.values()];
    for (const g of found) {
      s.grids.push(g);
      for (const key of chunksOf(g.box)) {
        const set = grids.get(key) ?? new Set<Grid>();
        grids.set(key, set);
        set.add(g);
      }
    }
    stands(s.group, true);
    console.info(`nordic ${key}: ${houses} houses, ${heavy} triangles, ${Math.round(ms)} ms`);
  };
  const begin = (key: string, block: Block, mine: ReadonlySet<number>): void => {
    const s: Stood = { block, turn: (turn += 1), group: new THREE.Group(), chunks: [], grids: [] };
    s.group.name = "nordic";
    up.set(key, s);
    scene.add(s.group);
    void work<Built | string>({ key, turn: s.turn, sites: sitesOf(block, mine) } satisfies Asked).then((said) => {
      if (typeof said === "string") console.warn("no generated houses", said);
      else if (said) built(said);
      else if (up.get(key) === s) {
        drop(s);
        up.delete(key);
      }
    });
  };
  const show = (x: number, y: number, lift: number): void => {
    if (!near) return;
    skins.lit.emissiveIntensity = 0.04 + uni.uNight.value * 1.6;
    skins.glow.emissiveIntensity = 0.03 + uni.uNight.value * 0.7;
    const { style } = world.get(),
      own = cityOf(style).houses !== null && !shows(style, "old");
    for (const [key, s] of up)
      if (s.block.gone) {
        drop(s);
        up.delete(key);
        seen.delete(key);
      }
    for (const [key, mine] of taken) {
      const [i, j] = key.split(",").map(Number),
        block = blockAt(i, j);
      if (!block || block.gone || up.get(key)?.block === block) continue;
      const since = seen.get(key) ?? performance.now();
      seen.set(key, since);
      if (!ROUND.every(([a, b]) => blockAt(i + a, j + b)) && performance.now() - since < PATIENCE) continue;
      const was = up.get(key);
      if (was) drop(was);
      begin(key, block, mine);
      break;
    }
    for (const s of up.values()) {
      s.group.visible = own;
      for (const c of s.chunks) {
        const half = place.chunk / 2,
          far = Math.hypot(Math.max(0, Math.abs(x - c.x) - half), Math.max(0, Math.abs(y - c.y) - half), lift),
          fine = far < place.near + (c.near.visible ? place.slack : 0);
        c.near.visible = fine;
        c.far.visible = !fine;
      }
    }
  };
  const top = (x: number, y: number): number | null => {
    const set = grids.get(`${Math.floor(x / place.chunk)},${Math.floor(y / place.chunk)}`);
    if (!set) return null;
    let most: number | null = null;
    for (const g of set) {
      const high = heightAt(g, x, y);
      if (high !== null && (most === null || high > most)) most = high;
    }
    return most;
  };
  return { marksFor, show, covers: inside, top };
};
