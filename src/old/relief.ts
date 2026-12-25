import type * as THREE from "three";
import type { Block } from "../city/block";
import { drops } from "../city/slope.ts";

type Height = (x: number, y: number) => number | null;
const CELL = 128, held = new WeakMap<Block, Map<string, Float32Array>>();
/** The ground of blocks as their data has it, without water, stairs or what is laid over it. */
export const groundOf = (blocks: readonly Block[]): Height => (x, y) => {
  const b = blocks.find((q) => q.i === Math.floor(x / CELL) && q.j === Math.floor(y / CELL));
  if (!b) return null;
  const { n, ground: G } = b, u = (x - b.i * CELL) / 2, v = (y - b.j * CELL) / 2, a = Math.min(n - 2, Math.floor(u)), c = Math.min(n - 2, Math.floor(v)), p = u - a, q = v - c, o = c * n + a;
  return (G[o] * (1 - p) + G[o + 1] * p) * (1 - q) + (G[o + n] * (1 - p) + G[o + n + 1] * p) * q;
};
/** The heights of a block taken from another ground. */
export const sampled = ({ i, j, n, ground }: Block, height: Height): Float32Array => Float32Array.from(ground, (z, k) => height(i * CELL + (k % n) * 2, j * CELL + Math.floor(k / n) * 2) ?? z);
/** Gives the drawn ground of a block other heights, and no shade of a bridge that is gone. Null gives it back its own. */
export const bend = (block: Block, G: Float32Array | null): void => {
  const { land: { geometry: g }, n } = block, names = ["position", "normal", "drop", "shade"], at = (name: string) => g.getAttribute(name) as THREE.BufferAttribute, had = held.get(block);
  if (had) { for (const [name, own] of had) { (at(name).array as Float32Array).set(own); at(name).needsUpdate = true; } held.delete(block); }
  if (!G) return;
  held.set(block, new Map(names.map((name) => [name, Float32Array.from(at(name).array)])));
  const fall = drops(G, n), [position, normal, drop, shade] = names.map(at), old = block.ground;
  for (let k = 0; k < n * n; k += 1) {
    if (Math.abs(G[k] - old[k]) < 0.02) continue;
    const u = k % n, v = Math.floor(k / n), a = Math.max(0, u - 1), b = Math.min(n - 1, u + 1), c = Math.max(0, v - 1), d = Math.min(n - 1, v + 1), sx = (G[v * n + b] - G[v * n + a]) / ((b - a) * 2), sy = (G[d * n + u] - G[c * n + u]) / ((d - c) * 2), l = Math.hypot(sx, sy, 1);
    position.setY(k, G[k]); normal.setXYZ(k, -sx / l, 1 / l, sy / l); drop.setX(k, fall[k]); shade.setX(k, 0);
  }
  for (const name of names) at(name).needsUpdate = true;
};
