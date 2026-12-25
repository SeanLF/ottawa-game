import { CELL, FORGET, HALF, me, name, REACH } from "../core";
import { type Eye, farFrom, MOST, rim, type Spot, surplus, worth } from "../reach";
import type { Block } from "./block";
import { nearest, sourced } from "./sourced";

const ROUND = [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]], NEXT = [[1, 0], [-1, 0], [0, 1], [0, -1]], AGAIN = 6000, CLOSE = 420;
interface Ways { raise: (i: number, j: number, was?: Block) => Promise<Block>; raze: (b: Block) => void; goal: () => Spot | null; speed: () => [vx: number, vy: number] }
export const growth = (blocks: Map<string, Block>, { raise, raze, goal, speed }: Ways) => {
  const busy = new Map<string, number>(), sour = new Map<string, number>();
  const away = ({ i, j }: Pick<Block, "i" | "j">): number => farFrom(i * CELL + HALF, j * CELL + HALF, me, goal());
  let took = 0;
  /** While the view turns, only blocks close by are fetched. */
  const grow = (rests = true): void => {
    if (busy.size >= (blocks.size < 9 ? 9 : 5)) return;
    const to = goal() ?? me, here = [Math.floor(to.x / CELL), Math.floor(to.y / CELL)], edge = new Map<string, [number, number]>(), [vx, vy] = speed(), eye: Eye = { x: me.x, y: me.y, vx, vy, look: me.look };
    const first = nearest(here[0], here[1]);
    edge.set(name(...first), first);
    for (const [a, b] of ROUND) edge.set(name(here[0] + a, here[1] + b), [here[0] + a, here[1] + b]);
    for (const t of blocks.values()) for (const [a, b] of NEXT) edge.set(name(t.i + a, t.j + b), [t.i + a, t.j + b]);
    let best: [string, [number, number]] | null = null, least = Infinity;
    const last = Math.min(rests ? Infinity : CLOSE, rim([...blocks.values()].map(away), busy.size, MOST, CELL));
    for (const [key, [i, j]] of edge) {
      if (!sourced(i, j) || blocks.has(key) || busy.has(key) || (sour.get(key) ?? 0) > performance.now() || away({ i, j }) > last) continue;
      const v = worth(i * CELL + HALF, j * CELL + HALF, eye, goal(), REACH, FORGET);
      if (v < least) [best, least] = [[key, [i, j]], v];
    }
    if (!best) return;
    const [key, c] = best, from = performance.now();
    busy.set(key, 1);
    raise(...c).then((t) => { took = performance.now() - from; blocks.set(key, t); }, (e) => { console.warn("piece failed", key, String(e)); sour.set(key, performance.now() + AGAIN); }).finally(() => busy.delete(key));
    grow(rests);
  };
  const again = (t: Block): void => {
    const key = name(t.i, t.j);
    if (busy.has(key)) return;
    busy.set(key, 1);
    raise(t.i, t.j, t).then((next) => { if (blocks.get(key) !== t) { raze(next); return; } raze(t); blocks.set(key, next); }, (e) => { console.warn("piece not redone", key, String(e)); }).finally(() => busy.delete(key));
  };
  return {
    busy, grow, again, took: () => took,
    forget: () => { for (const t of new Set([...[...blocks.values()].filter((b) => away(b) > FORGET), ...surplus(blocks.values(), away, MOST)])) { raze(t); blocks.delete(name(t.i, t.j)); } },
  };
};
