import { CELL, FORGET, HALF, me, name, REACH } from "../core";
import { type Eye, farFrom, type Spot, worth } from "../reach";
import type { Block } from "./block";
import { nearest, sourced } from "./sourced";

const ROUND = [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]], NEXT = [[1, 0], [-1, 0], [0, 1], [0, -1]], AGAIN = 6000;
interface Ways { raise: (i: number, j: number, was?: Block) => Promise<Block>; raze: (b: Block) => void; goal: () => Spot | null; speed: () => [vx: number, vy: number] }
export const growth = (blocks: Map<string, Block>, { raise, raze, goal, speed }: Ways) => {
  const busy = new Map<string, number>(), sour = new Map<string, number>();
  let took = 0;
  const grow = (): void => {
    if (busy.size >= (blocks.size < 9 ? 9 : 5)) return;
    const to = goal() ?? me, here = [Math.floor(to.x / CELL), Math.floor(to.y / CELL)], edge = new Map<string, [number, number]>(), [vx, vy] = speed(), eye: Eye = { x: me.x, y: me.y, vx, vy, look: me.look };
    const first = nearest(here[0], here[1]);
    edge.set(name(...first), first);
    for (const [a, b] of ROUND) edge.set(name(here[0] + a, here[1] + b), [here[0] + a, here[1] + b]);
    for (const t of blocks.values()) for (const [a, b] of NEXT) edge.set(name(t.i + a, t.j + b), [t.i + a, t.j + b]);
    let best: [string, [number, number]] | null = null, least = Infinity;
    for (const [key, [i, j]] of edge) {
      if (!sourced(i, j) || blocks.has(key) || busy.has(key) || (sour.get(key) ?? 0) > performance.now()) continue;
      const v = worth(i * CELL + HALF, j * CELL + HALF, eye, goal(), REACH, FORGET);
      if (v < least) [best, least] = [[key, [i, j]], v];
    }
    if (!best) return;
    const [key, c] = best, from = performance.now();
    busy.set(key, 1);
    raise(...c).then((t) => { took = performance.now() - from; blocks.set(key, t); }, (e) => { console.warn("piece failed", key, String(e)); sour.set(key, performance.now() + AGAIN); }).finally(() => busy.delete(key));
    grow();
  };
  const again = (t: Block): void => {
    const key = name(t.i, t.j);
    if (busy.has(key)) return;
    busy.set(key, 1);
    raise(t.i, t.j, t).then((next) => { if (blocks.get(key) !== t) { raze(next); return; } raze(t); blocks.set(key, next); }, (e) => { console.warn("piece not redone", key, String(e)); }).finally(() => busy.delete(key));
  };
  return {
    busy, grow, again, took: () => took,
    forget: () => { for (const [key, t] of blocks) if (farFrom(t.i * CELL + HALF, t.j * CELL + HALF, me, goal()) > FORGET) { raze(t); blocks.delete(key); } },
  };
};
