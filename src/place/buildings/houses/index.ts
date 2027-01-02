import * as THREE from "three";
import { CELL, me, name, stands } from "../../../base/core/runtime-globals.ts";
import { tall } from "../../../base/core/solid-registry.ts";
import { type Field, heightIn } from "../../../base/design/height-grid.ts";
import { meshesIn } from "../../../base/drawing/bundle-eligibility.ts";
import { oneCopy } from "../../../base/drawing/free-after-upload.ts";
import { spare, tablet } from "../../../base/quality/settings.ts";
import type { Block } from "../../ground/city-blocks/block.ts";
import { drives, type Kerb, kerbs } from "../../ground/roads/road-network.ts";
import type { Board } from "../building-models/signboard.ts";
import { stationOf } from "../emergency-stations/stations.ts";
import { stood } from "../old-town/surviving-buildings.ts";
import { emptied, type Form, fits, type State, stateOf } from "./detail-level.ts";
import { away, type Box, covered } from "./footprint-sides.ts";
import kinds from "./house-kinds.json" with { type: "json" };
import { type Lot, learns, type Site, whose } from "./house-lots.ts";
import { skins } from "./house-materials.ts";
import { kindTable, rows, SURE } from "./house-schema.ts";
import type { Made, Told } from "./houses.worker.ts";
import type { Firm } from "./mesh-builder.ts";
import type { Packed } from "./mesh-packing.ts";
import { porchSolid } from "./porch-collision.ts";
import { siteFrom } from "./street-facing.ts";
import { told } from "./taught-houses.ts";

const list = rows.parse(told).filter((r) => r.sure >= SURE),
  byOwn = new Map(list.map((r) => [r.own, r]));
interface Stood {
  block: Block;
  turn: number;
  sites: Site[];
  form: Form | null;
  asked: boolean;
  boards: Board[] | null;
  tops: Field | null;
  free: (() => void) | null;
  over: Box;
  now: THREE.Group | null;
  next: THREE.Group | null;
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
const BESIDE = 4,
  standing = (firm: readonly Firm[], [x0, y0, x1, y1]: Box) =>
    tall.add(porchSolid(firm), () => true, [x0 - BESIDE, y0 - BESIDE, x1 + BESIDE, y1 + BESIDE]);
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
  tell({ rows: list, kinds: kindTable.parse(kinds) });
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
    for (const m of meshesIn(g)) m.geometry.dispose();
  };
  worker.addEventListener(
    "message",
    ({ data: { key, turn: of, form, packs, boards, tops, firm } }: MessageEvent<Made>) => {
      const s = up.get(key);
      if (s?.turn !== of) return;
      s.next = together(new THREE.Group());
      s.next.name = "houses";
      s.next.userData.block = key;
      s.form = form;
      s.boards = boards;
      s.tops = tops;
      s.free?.();
      s.free = firm.length ? standing(firm, s.over) : null;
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
    },
  );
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
    const site = siteFrom(lot, k, block, near, solid);
    return site ? [site] : [];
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
      free: was?.free ?? null,
      now: was?.now ?? null,
      next: null,
      lacks,
    };
    drop(was?.next ?? null);
    up.set(key, s);
    tell({
      key,
      turn: s.turn,
      sites: s.sites,
      shops: block.signs,
      aged: "homes" in block,
      stood: s.sites.map((q) => q.own).filter(stood),
    });
  };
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
  const show = (blocks: ReadonlyMap<string, Block>, x: number, y: number, lift = 0) => {
    for (const [key, s] of up)
      if (emptied(s.block, blocks.get(key))) {
        drop(s.now);
        drop(s.next);
        s.free?.();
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
  const top = (x: number, y: number): number | null => {
    let best: number | null = null;
    for (const { over, tops } of up.values()) {
      const z = tops && away(over, x, y) < 1 ? heightIn(tops, x, y) : null;
      if (z !== null && (best === null || z > best)) best = z;
    }
    return best;
  };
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
    state,
    has: (own: number) => byOwn.has(own) || stationOf(own) !== null,
    draws: (lot: Lot) => lot.row !== undefined || byOwn.has(lot.own) || learns(lot),
    up,
    list,
  };
};
