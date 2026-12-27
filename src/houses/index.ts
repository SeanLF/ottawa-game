import * as THREE from "three";
import type { Block } from "../city/block";
import { CELL, me, name, stands } from "../core/core";
import { spare, tablet } from "../detail/settings";
import { stood } from "../old/stock";
import { type Field, heightIn } from "../design/field.ts";
import { oneCopy } from "../draw/onecopy";
import { drives, type Kerb, kerbs } from "../road/roads";
import { stationOf } from "../stations/stations.ts";
import type { Board } from "../buildings/signboard";
import { shutBy } from "./house";
import type { Made, Told } from "./houses.worker";
import { learns, type Lot, placeOf, type Site, whose } from "./lot";
import { away, type Box, covered, outlines, type Side } from "./outline";
import type { Packed } from "./pack";
import { told } from "./known.ts";
import { rows, SURE } from "./shape";
import { skins } from "./skin";
import { emptied, fits, type Form, type State, stateOf } from "./state.ts";

const list = rows.parse(told).filter((r) => r.sure >= SURE),
  byOwn = new Map(list.map((r) => [r.own, r])),
  taught = list.map(placeOf);
interface Stood {
  block: Block;
  turn: number;
  sites: Site[];
  form: Form | null;
  asked: boolean;
  boards: Board[] | null;
  tops: Field | null /** What its houses cover: large ones reach into the next block. */;
  over: Box;
  now: THREE.Group | null;
  next: THREE.Group | null /** Neighbour blocks that were not there yet when its houses were read: a side towards them counted as free. */;
  lacks: Map<string, [i: number, j: number]>;
}
const meshed = ({ index, parts }: Packed, material: THREE.Material, shadow: boolean) => {
  const g = new THREE.BufferGeometry();
  for (const { name, list: own, width, share } of parts)
    g.setAttribute(name, new THREE.BufferAttribute(own, width, share));
  g.setIndex(new THREE.BufferAttribute(index, 1));
  g.computeBoundingSphere();
  const m = new THREE.Mesh(oneCopy(g), material);
  m.customDepthMaterial = skins.cast;
  m.castShadow = shadow;
  m.receiveShadow = true;
  return m;
};
/** Metres from the middle of a side to the street in front of it, or null when there is none or another house stands between. */
const streetAt = (
  { a, b }: Side,
  near: (x: number, y: number) => Kerb | null,
  solid: (x: number, y: number) => boolean,
): number | null => {
  const l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1,
    nx = (b[1] - a[1]) / l,
    ny = -(b[0] - a[0]) / l,
    x = (a[0] + b[0]) / 2,
    y = (a[1] + b[1]) / 2;
  for (let d = 1.5; d < 26; d += 3) {
    if (solid(x + nx * d, y + ny * d)) return null;
    if ((near(x + nx * d, y + ny * d)?.off ?? 99) < 1) return d;
  }
  return null;
};

const ROUND = [
  [0, 0],
  [1, 0],
  [-1, 0],
  [0, 1],
  [0, -1],
  [1, 1],
  [-1, 1],
  [1, -1],
  [-1, -1],
] as const;
const alike = (a: Site[], b: Site[]): boolean =>
  a.length === b.length &&
  a.every((s, k) => String(s.shut) === String(b[k].shut) && String(s.street) === String(b[k].street));

/** Houses in the manner of photographs: in Today they stand in place of the plain walls of their block. `together` lets the parts of one group appear in the same moment. */
export const houses = (
  scene: THREE.Scene,
  {
    block: blockAt,
    together,
  }: { block: (i: number, j: number) => Block | undefined; together: <T extends THREE.Object3D>(group: T) => T },
) => {
  const up = new Map<string, Stood>(),
    worker = new Worker(new URL("./houses.worker.ts", import.meta.url), { type: "module" }),
    tell = (say: Told) => worker.postMessage(say);
  let near: ((x: number, y: number) => Kerb | null) | null = null,
    turn = 0,
    broken = false;
  drives().then(
    ({ ways }) => {
      near = kerbs(ways);
    },
    () => {
      near = () => null;
    },
  );
  const drop = (g: THREE.Group | null) => {
    if (!g) return;
    scene.remove(g);
    for (const m of g.children) (m as THREE.Mesh).geometry.dispose();
  };
  worker.addEventListener("message", ({ data: { key, turn: of, form, packs, boards, tops } }: MessageEvent<Made>) => {
    const s = up.get(key);
    if (s?.turn !== of) return;
    s.next = together(new THREE.Group());
    s.next.name = "houses";
    s.next.userData.block = key;
    s.form = form;
    s.boards = boards;
    s.tops = tops;
    s.asked = false;
    scene.add(stands(s.next, true));
    for (const { solid: walls, glass, panes } of packs) {
      if (walls) s.next.add(meshed(walls, skins.walls, true));
      if (glass) {
        const m = meshed(glass, skins.glass, false);
        m.userData.panes = panes;
        s.next.add(m);
      }
    }
  });
  worker.addEventListener("error", (e) => {
    broken = true;
    console.warn("no photo houses", e.message);
  });
  const crowds = new WeakMap<Block, ReturnType<typeof whose>>(),
    crowd = (b: Block) => {
      const had = crowds.get(b) ?? whose(b.whole);
      crowds.set(b, had);
      return had;
    };
  const siteOf = (block: Block, lot: Lot, lacks: Stood["lacks"]): Site[] => {
    const k = block.own.indexOf(lot.own),
      solid = (x: number, y: number) => {
        const i = Math.floor(x / CELL),
          j = Math.floor(y / CELL),
          other = blockAt(i, j);
        if (!other) lacks.set(name(i, j), [i, j]);
        return crowd(block)(x, y, k) >= 0 || (other !== undefined && other !== block && crowd(other)(x, y, -1) >= 0);
      };
    const rings = outlines(block.whole, block.feet, k),
      sides = rings[0]?.sides ?? [];
    return rings.length
      ? [
          {
            ...lot,
            rings,
            shut: rings.map((r) => r.sides.map((s) => shutBy(s, solid))),
            street: sides.map((s) => near && streetAt(s, near, solid)),
            seed: (Math.abs(lot.own * 0.61803) % 1) * 97,
          },
        ]
      : [];
  };
  const learn = (
    key: string,
    block: Block,
    was?: Stood,
    lacks: Stood["lacks"] = new Map(),
    sites = block.lots.flatMap((l) => siteOf(block, l, lacks)),
  ) => {
    const s: Stood = {
      block,
      turn: (turn += 1),
      sites,
      over: covered(sites.flatMap((q) => q.rings)),
      form: null,
      asked: false,
      boards: null,
      tops: was?.tops ?? null,
      now: was?.now ?? null,
      next: null,
      lacks,
    };
    drop(was?.next ?? null);
    up.set(key, s);
    tell({ key, turn: s.turn, sites: s.sites, shops: block.signs, aged: "homes" in block });
  };
  /** A neighbour has come: the houses beside it are read once more, and built again only when a side of them is no longer free. */
  const late = ({ lacks }: Stood): boolean => {
    for (const [i, j] of lacks.values()) if (blockAt(i, j)) return true;
    return false;
  };
  const reread = () => {
    for (const [key, s] of up)
      if (late(s)) {
        const lacks: Stood["lacks"] = new Map(),
          sites = s.block.lots.flatMap((l) => siteOf(s.block, l, lacks));
        if (alike(sites, s.sites)) s.lacks = lacks;
        else learn(key, s.block, s, lacks, sites);
        return;
      }
  };
  /** Every frame: at most one new block is read and at most one is ordered from the worker, the nearest first. */
  const show = (blocks: ReadonlyMap<string, Block>, x: number, y: number, lift = 0) => {
    for (const [key, s] of up)
      if (emptied(s.block, blocks.get(key))) {
        drop(s.now);
        drop(s.next);
        up.delete(key);
        tell({ key, turn: s.turn, gone: true });
      }
    if (!near) return;
    const gap = (b: Block) =>
      Math.hypot(Math.max(b.i * CELL - x, 0, x - (b.i + 1) * CELL), Math.max(b.j * CELL - y, 0, y - (b.j + 1) * CELL));
    let fresh: [string, Block] | null = null,
      far = Infinity;
    for (const [key, b] of blocks)
      if (b.lots.length && up.get(key)?.block !== b && gap(b) < far) {
        far = gap(b);
        fresh = [key, b];
      }
    if (fresh) learn(fresh[0], fresh[1], up.get(fresh[0]));
    else reread();
    let next: [string, Stood, Form] | null = null,
      best = Infinity;
    for (const [key, s] of up) {
      if (s.next?.children.every((m) => m.layers.mask & 1)) {
        drop(s.now);
        s.now = s.next;
        s.next = null;
      }
      const d = Math.hypot(Math.max(0, away(s.over, x, y)), lift),
        form = fits(d, s.form, spare ? (tablet.housesMax as Form) : "deep");
      if (!s.asked && !s.next && s.form !== form && d < best) {
        best = d;
        next = [key, s, form];
      }
    }
    if (next) {
      const [key, s, form] = next;
      s.asked = true;
      tell({ key, turn: s.turn, form });
    }
  };
  /** Is this a place at the front of such a house? Its awnings are the ones in its row, so the signs hang none. */
  const at = (x: number, y: number) => {
    return [...up.values()].some(
      ({ over, sites }) =>
        away(over, x, y) < 1 &&
        sites.some((q) =>
          q.rings[0].sides.some(({ a, b: e }) => {
            const dx = e[0] - a[0],
              dy = e[1] - a[1],
              l = dx * dx + dy * dy,
              t = ((x - a[0]) * dx + (y - a[1]) * dy) / l;
            return t > 0 && t < 1 && Math.abs((x - a[0]) * dy - (y - a[1]) * dx) / Math.sqrt(l) < 1;
          }),
        ),
    );
  };
  /** Where the names of a block can stand on its houses, or null while that is not known yet. */
  const boards = (i: number, j: number) => {
    const b = blockAt(i, j),
      s = up.get(`${i},${j}`);
    return b?.lots.length ? (s?.block === b ? s.boards : null) : [];
  };
  const state = (i: number, j: number): State => {
    const key = `${i},${j}`,
      block = blockAt(i, j),
      s = up.get(key);
    return stateOf(
      block?.lots.length ?? 0,
      s && s.block === block && !late(s)
        ? { far: Math.hypot(Math.max(0, away(s.over, me.x, me.y)), me.lift), form: s.form }
        : null,
      broken,
      spare ? (tablet.housesMax as Form) : "deep",
    );
  };
  /** The height of the roof that is drawn at a place, over the sea, or null where none of these houses is. */
  const top = (x: number, y: number): number | null => {
    let best: number | null = null;
    for (const { over, tops } of up.values()) {
      const z = tops && away(over, x, y) < 1 ? heightIn(tops, x, y) : null;
      if (z !== null && (best === null || z > best)) best = z;
    }
    return best;
  };
  /** The house in whose outline a place is, of any kind, by its number in OpenStreetMap, or null. */
  const here = (x: number, y: number): number | null => {
    const i = Math.floor(x / CELL),
      j = Math.floor(y / CELL);
    for (const [a, b] of ROUND) {
      const block = blockAt(i + a, j + b);
      const k = block ? crowd(block)(x, y, -1) : -1;
      if (block && k >= 0) return block.own[k];
    }
    return null;
  };
  return {
    show,
    at,
    boards,
    top,
    here,
    /** Are the houses of this block in the scene in the version for the player's distance, shown or not? Not while they still have to be read again beside a neighbour that has come. */ state,
    /** Was this house read off a photograph? */ has: (own: number) => byOwn.has(own) || stationOf(own) !== null,
    /** Is this house drawn here, from its own photograph or from those of its neighbours? */ draws: (lot: Lot) =>
      lot.row !== undefined || byOwn.has(lot.own) || learns(lot, taught, stood(lot.own)),
    up,
    list,
  };
};
