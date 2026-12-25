import * as THREE from "three";
import type { Block } from "../city/block";
import { ASHLAR, BOARD, OAK } from "../water/kinds.ts";
import { byBlock, sheet } from "../water/sheet.ts";
import { built } from "../water/stone.ts";
import { surface } from "../water/surface.ts";
import { beam, BOTH, type Edge, heap, type Node, sweep } from "../water/sweep.ts";
import table from "./basin.json" with { type: "json" };
import { basined, holds, LEVEL, ring, toRing } from "./dock.ts";

const { bed, quay, boards, pace } = table, CELL = 128, OUT = 1.2, DEEP = LEVEL - bed + 0.4, HOME = [Math.floor(430 / CELL), Math.floor(330 / CELL)] as const;
/** A wall of stone with an oak beam on its edge, and boards behind it as far as the ground slopes away under them. */
const EDGES: Edge[] = [{ a: [0, "level", -DEEP], b: [0, "top", -0.28], kind: ASHLAR }, { a: [0, "top", -0.28], b: [0, "top", 0.1], kind: OAK }, { a: [0, "top", 0.1], b: [0.32, "top", 0.1], kind: OAK }, { a: [0.32, "top", 0.1], b: [0.32, "top", 0.02], kind: OAK }, { a: [0.32, "top", 0.02], b: [boards, "top", 0.02], kind: BOARD }, { a: [boards, "top", 0.02], b: [boards, "top", -0.7], kind: BOARD }];
type Wet = (x: number, y: number) => boolean;
/** The walls of the basin as runs of places. Where the canal goes through it there is none. */
const walls = (wet: Wet): Node[][] => {
  const area = ring.reduce((sum, [x, y], k) => { const [u, v] = ring[(k + 1) % ring.length]; return sum + x * v - u * y; }, 0), left = area > 0 ? 1 : -1, runs: Node[][] = [];
  let run: Node[] = [], s = 0;
  const close = (): void => { if (run.length > 1) runs.push(run); run = []; }, corner = (k: number): readonly number[] => ring[(k + ring.length) % ring.length], out = (k: number): [number, number] => { const [ax, ay] = corner(k), [bx, by] = corner(k + 1), l = Math.hypot(bx - ax, by - ay); return [((by - ay) / l) * left, (-(bx - ax) / l) * left]; };
  for (let k = 0; k <= ring.length; k += 1) {
    const [ax, ay] = corner(k), [bx, by] = corner(k + 1), l = Math.hypot(bx - ax, by - ay), n = Math.max(1, Math.round(l / pace)), own = out(k), last = out(k - 1), one = 1 + own[0] * last[0] + own[1] * last[1];
    for (let q = 0; q < (k === ring.length ? 1 : n); q += 1) {
      const x = ax + ((bx - ax) * q) / n, y = ay + ((by - ay) * q) / n, [ox, oy] = q || one < 0.3 ? own : [(own[0] + last[0]) / one, (own[1] + last[1]) / one];
      if (wet(x, y) || wet(x + own[0] * OUT, y + own[1] * OUT)) close(); else run.push({ x, y, ox, oy, top: quay, level: LEVEL, s });
      s += l / n;
    }
  }
  close();
  return runs;
};
/** The basin itself: water, walls and quays. It is there while the block in its middle is one of the 1890s. */
export const basin = (scene: THREE.Scene) => {
  const wets = new Map<Block, Block["wet"]>(), opened = new Map<THREE.BufferGeometry, [at: number, was: number[]][]>(), cut = new Map<Block, THREE.BufferGeometry[]>();
  let group: THREE.Group | null = null;
  const sink = (): void => { if (!group) return; scene.remove(group); for (const m of group.children) (m as THREE.Mesh).geometry.dispose(); group = null; };
  /** Takes away the walls of today's canal that would stand across the basin. */
  const open = (block: Block): void => {
    const own: THREE.BufferGeometry[] = [];
    block.group.traverse((o) => {
      const g = (o as THREE.Mesh).geometry as THREE.BufferGeometry | undefined, index = g?.index;
      if (!g || !index || !g.getAttribute("tell") || !g.getAttribute("look")) return;
      const at = g.getAttribute("position"), list = index.array as Uint32Array, gone: [number, number[]][] = [];
      for (let k = 0; k < list.length; k += 3) if ([0, 1, 2].every((q) => { const x = at.getX(list[k + q]), y = -at.getZ(list[k + q]); return holds(x, y) || toRing(x, y) < 0.8; })) { gone.push([k, Array.from(list.subarray(k, k + 3))]); list.fill(list[k], k, k + 3); }
      if (gone.length) { index.needsUpdate = true; opened.set(g, gone); own.push(g); }
    });
    cut.set(block, own);
  };
  return {
    lay: (block: Block, around: readonly Block[]): void => {
      const { i, j } = block;
      if (!basined(i, j)) return;
      if (!wets.has(block)) { const was = block.wet; wets.set(block, was); block.wet = (x, y) => was?.(x, y) ?? (holds(x, y) ? LEVEL : null); open(block); }
      if (i !== HOME[0] || j !== HOME[1]) return;
      sink();
      const canal = (x: number, y: number): boolean => { const b = around.find((q) => q.i === Math.floor(x / CELL) && q.j === Math.floor(y / CELL)), was = b && (wets.has(b) ? wets.get(b) : b.wet); return (was?.(x, y) ?? null) !== null; }, runs = walls(canal), h = heap(), places = runs.flat();
      for (const run of runs) { sweep(h, run, EDGES, BOTH, 3); for (let k = 2; k < run.length; k += 5) { const { x, y, ox, oy } = run[k]; beam(h, [x + ox * 0.55 - 0.13, y + oy * 0.55, quay], [x + ox * 0.55 + 0.13, y + oy * 0.55, quay], 0.26, 0.62, OAK, LEVEL); } }
      group = new THREE.Group();
      group.name = "canal basin";
      for (const tris of byBlock([ring.map(([x, y]): [number, number] => [x, y])]).values()) {
        const { rows, index } = sheet(tris, (x, y) => { const far = places.reduce((least, p) => Math.min(least, Math.hypot(p.x - x, p.y - y)), 40); return [LEVEL - 0.03, far, 1, 0.9, far, far, quay - LEVEL]; });
        group.add(surface(rows, index, []));
      }
      if (h.index.length) group.add(built(h));
      scene.add(group);
    },
    lift: (block: Block): void => {
      if (!wets.has(block)) return;
      block.wet = wets.get(block); wets.delete(block);
      for (const g of cut.get(block) ?? []) { const index = g.index; if (index) { for (const [at, was] of opened.get(g) ?? []) (index.array as Uint32Array).set(was, at); index.needsUpdate = true; } opened.delete(g); }
      cut.delete(block);
      if (block.i === HOME[0] && block.j === HOME[1]) sink();
    },
  };
};
