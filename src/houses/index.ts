import * as THREE from "three";
import type { Block } from "../city/block";
import { house } from "./house";
import { outlines, type Ring } from "./outline";
import told from "./rows.json";
import { type Row, rows } from "./shape";
import type { Glass, Heap } from "./sink";
import { skins } from "./skin";

const FINE = 150, SLACK = 25, SHOWN = 620;
/** Below this the picture showed too little to build from. */
const SURE = 0.4;
const list = rows.parse(told).filter((r) => r.sure >= SURE), byOwn = new Map(list.map((r) => [r.own, r]));
interface Stood { row: Row; block: Block; rings: Ring[]; mid: [number, number]; fine: boolean; group: THREE.Group }
const short = (list: number[]) => Uint16Array.from(list, (v) => Math.round(Math.min(1, Math.max(0, v)) * 65535)), signed = (list: number[]) => Int8Array.from(list, (v) => Math.round(v * 127));
const meshed = (h: Heap | Glass, home: readonly number[], material: THREE.Material) => {
  const g = new THREE.BufferGeometry(), n = h.at.length / 3, homes = new Float32Array(n * 3);
  for (let k = 0; k < n; k += 1) homes.set(home, k * 3);
  g.setAttribute("position", new THREE.Float32BufferAttribute(h.at, 3));
  g.setAttribute("normal", new THREE.BufferAttribute(signed(h.up), 3, true));
  g.setAttribute("home", new THREE.BufferAttribute(homes, 3));
  if ("tone" in h) { g.setAttribute("color", new THREE.BufferAttribute(short(h.tone), 4, true)); g.setAttribute("_wall", new THREE.Float32BufferAttribute(h.wall, 4)); }
  else g.setAttribute("room", new THREE.Float32BufferAttribute(h.room, 4));
  g.setIndex(n > 65535 ? new THREE.Uint32BufferAttribute(h.index, 1) : new THREE.Uint16BufferAttribute(h.index, 1));
  const m = new THREE.Mesh(g, material);
  m.customDepthMaterial = skins.cast;
  m.castShadow = "tone" in h;
  m.receiveShadow = true;
  return m;
};

/** Houses read off photographs: in Today they stand in place of the plain walls of their block. `kept` is false for a house the player has changed himself: that one keeps the plain walls. */
export const houses = (scene: THREE.Scene, solid: (x: number, y: number) => boolean) => {
  const up = new Map<number, Stood>();
  const clear = (s: Stood) => { for (const m of s.group.children) (m as THREE.Mesh).geometry.dispose(); s.group.clear(); };
  const drop = (own: number, s: Stood) => { clear(s); scene.remove(s.group); up.delete(own); };
  const build = (s: Stood, fine: boolean) => {
    clear(s);
    for (const ring of s.rings) {
      const seed = (Math.abs(s.row.own * 0.61803) % 1) * 97, room = Math.floor(seed) % 12 + 12, made = house({ row: s.row, ring, beside: solid, seed, room, fine }), home = [...s.mid, ring.base];
      s.group.add(meshed(made.solid, home, skins.walls), meshed(made.glass, home, skins.glass));
    }
    s.fine = fine;
  };
  const show = (blocks: Iterable<Block>, x: number, y: number, kept: (own: number) => boolean) => {
    const all = new Set(blocks);
    for (const [own, s] of up) if (!all.has(s.block) || !kept(own)) drop(own, s);
    for (const block of all) for (const [k, own] of block.own.entries()) {
      const row = byOwn.get(own);
      if (!row || up.has(own) || !kept(own)) continue;
      const rings = outlines(block.whole, block.feet, k), at = rings.flatMap((r) => r.sides.map((s) => s.a));
      if (!at.length) continue;
      const group = new THREE.Group();
      scene.add(group);
      const stood: Stood = { row, block, rings, mid: [at.reduce((n, p) => n + p[0], 0) / at.length, at.reduce((n, p) => n + p[1], 0) / at.length], fine: false, group };
      up.set(own, stood);
      build(stood, false);
    }
    let next: Stood | null = null, best = Infinity;
    for (const s of up.values()) {
      const far = Math.hypot(s.mid[0] - x, s.mid[1] - y), fine = far < FINE + (s.fine ? SLACK : 0);
      s.group.visible = far < SHOWN;
      if (s.fine !== fine && far < best) { best = far; next = s; }
    }
    if (next) build(next, best < FINE + (next.fine ? SLACK : 0));
  };
  /** Is this a place at the front of such a house? Its awnings are the ones in its row, so the signs hang none. */
  const at = (x: number, y: number) => [...up.values()].some((s) => s.rings.some((r) => r.sides.some(({ a, b }) => { const dx = b[0] - a[0], dy = b[1] - a[1], l = dx * dx + dy * dy, t = ((x - a[0]) * dx + (y - a[1]) * dy) / l; return t > 0 && t < 1 && Math.abs((x - a[0]) * dy - (y - a[1]) * dx) / Math.sqrt(l) < 1; })));
  return { show, at, has: (own: number) => byOwn.has(own), up, list };
};
