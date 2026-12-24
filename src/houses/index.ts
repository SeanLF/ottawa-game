import * as THREE from "three";
import type { Block } from "../city/block";
import { shutBy } from "./house";
import type { Made, Order } from "./houses.worker";
import { outlines, type Ring } from "./outline";
import type { Packed } from "./pack";
import told from "./rows.json";
import { type Row, rows } from "./shape";
import { skins } from "./skin";

/** Below this the picture showed too little to build from. */
const SURE = 0.4;
const FINE = 150, SLACK = 25, SHOWN = 620;
const list = rows.parse(told).filter((r) => r.sure >= SURE), byOwn = new Map(list.map((r) => [r.own, r]));
interface Stood { row: Row; block: Block; rings: Ring[]; mid: [number, number]; /** What stands now, and what the worker makes for it. */ fine: boolean | null; coming: boolean | null; group: THREE.Group }
const meshed = ({ index, parts }: Packed, material: THREE.Material, shadow: boolean) => {
  const g = new THREE.BufferGeometry();
  for (const { name, list: own, width, share } of parts) g.setAttribute(name, new THREE.BufferAttribute(own, width, share));
  g.setIndex(new THREE.BufferAttribute(index, 1));
  g.computeBoundingSphere();
  const m = new THREE.Mesh(g, material);
  m.customDepthMaterial = skins.cast;
  m.castShadow = shadow;
  m.receiveShadow = true;
  return m;
};

/** Houses read off photographs: in Today they stand in place of the plain walls of their block. `kept` is false for a house the player has changed himself: that one keeps the plain walls. */
export const houses = (scene: THREE.Scene, solid: (x: number, y: number) => boolean) => {
  const up = new Map<number, Stood>(), worker = new Worker(new URL("./houses.worker.ts", import.meta.url), { type: "module" });
  const clear = (s: Stood) => { for (const m of s.group.children) (m as THREE.Mesh).geometry.dispose(); s.group.clear(); };
  const drop = (own: number, s: Stood) => { clear(s); scene.remove(s.group); up.delete(own); };
  worker.addEventListener("message", ({ data: { id, rings } }: MessageEvent<Made>) => {
    const s = up.get(id);
    if (!s) return;
    clear(s);
    for (const r of rings) s.group.add(meshed(r.solid, skins.walls, true), meshed(r.glass, skins.glass, false));
    s.fine = s.coming;
    s.coming = null;
  });
  worker.addEventListener("error", (e) => { console.warn("no photo houses", e.message); });
  const order = (s: Stood, fine: boolean) => {
    const seed = (Math.abs(s.row.own * 0.61803) % 1) * 97, room = (Math.floor(seed) % 12) + 12;
    s.coming = fine;
    worker.postMessage({ id: s.row.own, asks: s.rings.map((ring) => ({ row: s.row, ring, shut: ring.sides.map((side) => shutBy(side, solid)), seed, room, fine, home: [...s.mid, ring.base] })) } satisfies Order);
  };
  const show = (blocks: Iterable<Block>, x: number, y: number, kept: (own: number) => boolean) => {
    const all = new Set(blocks);
    for (const [own, s] of up) if (!all.has(s.block) || !kept(own)) drop(own, s);
    for (const block of all) for (const [k, own] of block.own.entries()) {
      const row = byOwn.get(own);
      if (!row || up.has(own) || !kept(own)) continue;
      const rings = outlines(block.whole, block.feet, k), at = rings.flatMap((r) => r.sides.map((s) => s.a));
      if (!at.length) continue;
      const stood: Stood = { row, block, rings, mid: [at.reduce((n, p) => n + p[0], 0) / at.length, at.reduce((n, p) => n + p[1], 0) / at.length], fine: null, coming: null, group: new THREE.Group() };
      scene.add(stood.group);
      up.set(own, stood);
      order(stood, false);
    }
    let next: Stood | null = null, best = Infinity;
    for (const s of up.values()) {
      const far = Math.hypot(s.mid[0] - x, s.mid[1] - y), fine = far < FINE + (s.fine ? SLACK : 0);
      s.group.visible = far < SHOWN;
      if (s.fine !== null && s.coming === null && s.fine !== fine && far < best) { best = far; next = s; }
    }
    if (next) order(next, !next.fine);
  };
  /** Is this a place at the front of such a house? Its awnings are the ones in its row, so the signs hang none. */
  const at = (x: number, y: number) => [...up.values()].some((s) => s.rings.some((r) => r.sides.some(({ a, b }) => { const dx = b[0] - a[0], dy = b[1] - a[1], l = dx * dx + dy * dy, t = ((x - a[0]) * dx + (y - a[1]) * dy) / l; return t > 0 && t < 1 && Math.abs((x - a[0]) * dy - (y - a[1]) * dx) / Math.sqrt(l) < 1; })));
  return { show, at, has: (own: number) => byOwn.has(own), up, list };
};
