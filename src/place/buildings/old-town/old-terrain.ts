import type * as THREE from "three";
import { type Held, rowsOf } from "../../../base/drawing/batch.ts";
import type { Block } from "../../ground/city-blocks/block.ts";
import { drops } from "../../ground/city-blocks/slope.ts";
import { banked, levelled } from "./canal-banks.ts";
import { basined, docked } from "./canal-dock.ts";
import { dug, quayed } from "./quay.ts";
import { graded, railed } from "./railway-layout.ts";

type Height = (x: number, y: number) => number | null;
const CELL = 128,
  held = new WeakMap<Block, Map<string, Float32Array>>(),
  paths = new WeakMap<Block, [Held, Float32Array][]>();
const between = (G: Float32Array, n: number, u: number, v: number): number => {
  const a = Math.max(0, Math.min(n - 2, Math.floor(u))),
    c = Math.max(0, Math.min(n - 2, Math.floor(v))),
    p = u - a,
    q = v - c,
    o = c * n + a;
  return (G[o] * (1 - p) + G[o + 1] * p) * (1 - q) + (G[o + n] * (1 - p) + G[o + n + 1] * p) * q;
};
export const groundOf =
  (blocks: readonly Block[]): Height =>
  (x, y) => {
    const b =
      blocks.find((q) => q.i === Math.floor(x / CELL) && q.j === Math.floor(y / CELL)) ??
      blocks.find(({ i, j }) => x >= i * CELL && x <= (i + 1) * CELL && y >= j * CELL && y <= (j + 1) * CELL);
    return b ? between(b.ground, b.n, (x - b.i * CELL) / 2, (y - b.j * CELL) / 2) : null;
  };
export const altered = (i: number, j: number): boolean => banked(i, j) || railed(i, j) || basined(i, j) || quayed(i, j);
export const bends = ({ i, j, unlaid }: Pick<Block, "i" | "j" | "unlaid">): boolean =>
  altered(i, j) || unlaid !== undefined;
export const earlier = (height: Height): Height => {
  const flat = docked(graded(levelled(height)));
  return (x, y) => {
    const z = flat(x, y);
    return z === null ? null : dug(x, y, z);
  };
};
export const sampled = ({ i, j, n, ground }: Block, height: Height): Float32Array =>
  Float32Array.from(ground, (z, k) => height(i * CELL + (k % n) * 2, j * CELL + Math.floor(k / n) * 2) ?? z);
const lower = (block: Block, G: Float32Array | null): void => {
  const send = (h: Held): void => {
    const at = h.bed.geometry.getAttribute("position") as THREE.BufferAttribute,
      { vertexStart, vertexCount } = h.bed.getGeometryRangeAt(h.geometry)!;
    at.addUpdateRange(vertexStart * 3, vertexCount * 3);
    at.needsUpdate = true;
  };
  for (const [h, was] of paths.get(block) ?? [])
    if (h.instance >= 0) {
      rowsOf(h, "position").set(was);
      send(h);
    }
  paths.delete(block);
  if (!G) return;
  paths.set(
    block,
    block.held
      .filter((h) => h.bed.geometry.hasAttribute("way"))
      .map((h) => {
        const at = rowsOf(h, "position"),
          was = Float32Array.from(at);
        for (let k = 0; k < at.length; k += 3) {
          const u = (at[k] - block.i * CELL) / 2,
            v = (-at[k + 2] - block.j * CELL) / 2,
            by = between(G, block.n, u, v) - between(block.ground, block.n, u, v);
          if (Math.abs(by) > 0.02) at[k + 1] += by;
        }
        send(h);
        return [h, was];
      }),
  );
};
export const bend = (
  block: Block,
  G: Float32Array | null,
  open: (x: number, y: number) => boolean = () => false,
): void => {
  const {
      land: { geometry: g },
      n,
    } = block,
    names = ["position", "normal", "drop", "shade"],
    at = (name: string) => g.getAttribute(name) as THREE.BufferAttribute,
    had = held.get(block);
  if (had) {
    for (const [name, own] of had) {
      (at(name).array as Float32Array).set(own);
      at(name).needsUpdate = true;
    }
    held.delete(block);
  }
  lower(block, G);
  if (!G) return;
  held.set(block, new Map(names.map((name) => [name, Float32Array.from(at(name).array)])));
  const fall = drops(G, n),
    [position, normal, drop, shade] = names.map(at),
    old = block.ground;
  for (let k = 0; k < n * n; k += 1) {
    const u = k % n,
      v = Math.floor(k / n);
    if (shade.getX(k) > 0 && open(block.i * CELL + u * 2, block.j * CELL + v * 2)) shade.setX(k, 0);
    if (Math.abs(G[k] - old[k]) < 0.02) continue;
    const a = Math.max(0, u - 1),
      b = Math.min(n - 1, u + 1),
      c = Math.max(0, v - 1),
      d = Math.min(n - 1, v + 1),
      sx = (G[v * n + b] - G[v * n + a]) / ((b - a) * 2),
      sy = (G[d * n + u] - G[c * n + u]) / ((d - c) * 2),
      l = Math.hypot(sx, sy, 1);
    position.setY(k, G[k]);
    normal.setXYZ(k, -sx / l, 1 / l, sy / l);
    drop.setX(k, fall[k]);
    shade.setX(k, 0);
  }
  for (const name of names) at(name).needsUpdate = true;
};
