import { CELL, HALF, me, name } from "../core";
import { constrained, quality } from "../detail/settings";
import limits from "../visit/limits.json";
import { type Eye, farFrom, flight, rim, type Spot, surplus, worth } from "../reach";
import type { Block } from "./block";
import { nearest, sourced } from "./sourced";
import { cellsWithin, NEAR, withNeighbours } from "../curtain";

const ROUND = [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]], NEXT = [[1, 0], [-1, 0], [0, 1], [0, -1]], AGAIN = 6000, FULL = 24, CLOSE = 420, STROLL = 3;
interface Ways { raise: (i: number, j: number, was?: Block) => Promise<Block>; raze: (b: Block) => void; goal: () => Spot | null; speed: () => [vx: number, vy: number]; covered: () => boolean }
export const growth = (blocks: Map<string, Block>, { raise, raze, goal, speed, covered }: Ways) => {
  const busy = new Map<string, number>(), sour = new Map<string, number>();
  const away = ({ i, j }: Pick<Block, "i" | "j">): number => farFrom(i * CELL + HALF, j * CELL + HALF, me, goal());
  let took = 0;
  /** While the view turns, only blocks close by are fetched. */
  const grow = (rests = true, spread = false): void => {
    const { reach, forget, blocks: most } = quality();
    if (busy.size >= (covered() ? FULL : 5)) return;
    const to = goal() ?? me, here = [Math.floor(to.x / CELL), Math.floor(to.y / CELL)], edge = new Map<string, [number, number]>(), [vx, vy] = speed(), eye: Eye = { x: me.x, y: me.y, vx, vy, look: me.look }, idle = spread && rests && busy.size === 0 && Math.hypot(vx, vy) < STROLL;
    if (!covered() && flight.swift) return;
    const first = nearest(here[0], here[1]);
    edge.set(name(...first), first);
    const hereCells = cellsWithin(to.x, to.y, NEAR, CELL);
    const need = new Set(hereCells.map(([i, j]) => name(i, j)));
    if (covered()) {
      for (const [i, j] of withNeighbours(hereCells)) edge.set(name(i, j), [i, j]);
    } else {
      for (const [i, j] of hereCells) edge.set(name(i, j), [i, j]);
      if (!constrained()) {
        for (const [i, j] of cellsWithin(to.x + vx * limits.lookAheadSeconds, to.y + vy * limits.lookAheadSeconds, NEAR, CELL)) {
          edge.set(name(i, j), [i, j]);
          need.add(name(i, j));
        }
      }
    }
    for (const [a, b] of ROUND) edge.set(name(here[0] + a, here[1] + b), [here[0] + a, here[1] + b]);
    if (spread && !constrained()) for (const t of blocks.values()) for (const [a, b] of NEXT) edge.set(name(t.i + a, t.j + b), [t.i + a, t.j + b]);
    let best: [string, [number, number]] | null = null, least = Infinity;
    const last = Math.min(rests || covered() ? Infinity : CLOSE, rim([...blocks.values()].map(away), busy.size, most, CELL));
    for (const [key, [i, j]] of edge) {
      if (!sourced(i, j) || blocks.has(key) || busy.has(key) || (sour.get(key) ?? 0) > performance.now() || away({ i, j }) > last) continue;
      const urgent = need.has(key), distance = away({ i, j });
      if (!urgent && ((!covered() && !spread) || distance > forget)) continue; // what `forget` would drop at once is not built
      const v = urgent || covered() ? distance + (urgent ? 0 : reach) : worth(i * CELL + HALF, j * CELL + HALF, eye, goal(), reach, forget, idle);
      if (v < least) [best, least] = [[key, [i, j]], v];
    }
    if (!best) return;
    const [key, c] = best, from = performance.now();
    busy.set(key, 1);
    raise(...c).then((t) => { took = performance.now() - from; blocks.set(key, t); }, (e) => { console.warn("piece failed", key, String(e)); sour.set(key, performance.now() + AGAIN); }).finally(() => busy.delete(key));
    if (covered() || !spread) grow(rests);
  };
  const again = (t: Block): void => {
    const key = name(t.i, t.j);
    if (busy.has(key)) return;
    busy.set(key, 1);
    raise(t.i, t.j, t).then((next) => { if (blocks.get(key) !== t) { raze(next); return; } raze(t); blocks.set(key, next); }, (e) => { console.warn("piece not redone", key, String(e)); }).finally(() => busy.delete(key));
  };
  return {
    busy, grow, again, took: () => took, failed: (i: number, j: number) => sour.has(name(i, j)),
    forget: () => {
      const { forget, blocks: most } = quality();
      /** What `grow` asks for around him stays, or the two build and drop the same block for ever: in the smallest city that was 14 times in 6 s. */
      const to = goal() ?? me, need = new Set(cellsWithin(to.x, to.y, NEAR, CELL).map(([i, j]) => name(i, j))), spare = [...blocks.values()].filter((b) => !need.has(name(b.i, b.j)));
      for (const t of new Set([...spare.filter((b) => away(b) > forget), ...surplus(spare, away, Math.max(0, most - (blocks.size - spare.length)))])) { raze(t); blocks.delete(name(t.i, t.j)); }
    },
  };
};
